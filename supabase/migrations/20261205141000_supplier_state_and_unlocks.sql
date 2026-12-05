CREATE FUNCTION public.guard_supplier_account_state()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') OR COALESCE(public.is_admin(auth.uid()), false) THEN
    RETURN NEW;
  END IF;

  IF (NEW.id, NEW.created_at, NEW.avg_rating, NEW.review_count, NEW.completed_projects,
      NEW.plan, NEW.trial_ends_at, NEW.trial_leads_used, NEW.lead_credits,
      NEW.stripe_customer_id, NEW.stripe_subscription_id, NEW.is_featured, NEW.is_verified,
      NEW.has_fskatt, NEW.has_fskatt_verified_at, NEW.credit_check_passed, NEW.credit_check_at)
    IS DISTINCT FROM
     (OLD.id, OLD.created_at, OLD.avg_rating, OLD.review_count, OLD.completed_projects,
      OLD.plan, OLD.trial_ends_at, OLD.trial_leads_used, OLD.lead_credits,
      OLD.stripe_customer_id, OLD.stripe_subscription_id, OLD.is_featured, OLD.is_verified,
      OLD.has_fskatt, OLD.has_fskatt_verified_at, OLD.credit_check_passed, OLD.credit_check_at) THEN
    RAISE EXCEPTION 'Supplier account state requires a trusted operator' USING ERRCODE='42501';
  END IF;

  -- Tax and credit decisions belong to the organisation that was checked.
  IF NEW.org_number IS DISTINCT FROM OLD.org_number THEN
    NEW.has_fskatt := false;
    NEW.has_fskatt_verified_at := NULL;
    NEW.credit_check_passed := false;
    NEW.credit_check_at := NULL;
    NEW.is_verified := false;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER guard_supplier_account_state BEFORE UPDATE ON public.supplier_profiles
FOR EACH ROW EXECUTE FUNCTION public.guard_supplier_account_state();

CREATE FUNCTION public.account_for_lead_unlock()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  supplier public.supplier_profiles%ROWTYPE;
  used_trial boolean;
BEGIN
  -- Background imports can preserve their existing accounting. PostgREST sessions must identify the supplier.
  IF auth.role() = 'service_role' OR
      (auth.role() IS NULL AND current_setting('role', true) NOT IN ('anon','authenticated')) THEN
    RETURN NULL;
  END IF;
  IF auth.role() IS DISTINCT FROM 'authenticated' OR NEW.supplier_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'A supplier session is required' USING ERRCODE='42501';
  END IF;

  IF NOT EXISTS (SELECT FROM public.projects WHERE id=NEW.project_id AND status='active'
      AND COALESCE(offer_count,0) < COALESCE(NULLIF(max_offers,0),5)) THEN
    RAISE EXCEPTION 'Project is not accepting offers' USING ERRCODE='42501';
  END IF;
  SELECT * INTO supplier FROM public.supplier_profiles WHERE id=NEW.supplier_id FOR NO KEY UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Supplier account not found' USING ERRCODE='42501';
  END IF;
  used_trial := COALESCE(supplier.plan='trial', false);
  IF supplier.plan IS DISTINCT FROM 'monthly' THEN
    IF COALESCE(supplier.lead_credits,0) <= 0 OR
        (used_trial AND (supplier.trial_ends_at IS NULL OR supplier.trial_ends_at <= now())) THEN
      RAISE EXCEPTION 'No available lead credit' USING ERRCODE='42501';
    END IF;
    UPDATE public.supplier_profiles SET
      lead_credits = lead_credits - 1,
      trial_leads_used = CASE WHEN used_trial THEN COALESCE(trial_leads_used,0)+1 ELSE trial_leads_used END
    WHERE id=NEW.supplier_id;
  END IF;
  IF NEW.used_trial_credit IS DISTINCT FROM used_trial THEN
    UPDATE public.unlocked_leads SET used_trial_credit=used_trial WHERE id=NEW.id;
  END IF;
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.account_for_lead_unlock() FROM PUBLIC, anon, authenticated;

-- AFTER INSERT charges only rows that were inserted, including when a retry uses ON CONFLICT DO NOTHING.
CREATE TRIGGER account_for_lead_unlock AFTER INSERT ON public.unlocked_leads
FOR EACH ROW EXECUTE FUNCTION public.account_for_lead_unlock();
