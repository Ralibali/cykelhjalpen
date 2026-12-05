-- Account creation uses the authenticated backend. Profile settings keep their existing update paths.
REVOKE INSERT ON public.profiles, public.supplier_profiles FROM PUBLIC, anon, authenticated;
DROP POLICY IF EXISTS "Users insert own profile" ON public.profiles;
DROP POLICY IF EXISTS "Supplier inserts own" ON public.supplier_profiles;

CREATE OR REPLACE FUNCTION public.guard_profile_identity_update()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF (NEW.role, NEW.is_bankid_verified, NEW.is_phone_verified)
       IS DISTINCT FROM (OLD.role, OLD.is_bankid_verified, OLD.is_phone_verified)
     AND current_user IN ('authenticated', 'anon')
     AND NOT COALESCE(public.is_admin(auth.uid()), false) THEN
    RAISE EXCEPTION 'Profile identity requires an administrator' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS guard_profile_identity_update ON public.profiles;
CREATE TRIGGER guard_profile_identity_update BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.guard_profile_identity_update();
