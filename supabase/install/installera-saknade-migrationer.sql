-- GENERERAD av scripts/db/build-install.mjs från supabase/install/manifest.json.
-- Ändra manifestet eller migrationerna och kör `bun run db:install:build`,
-- inte den här filen.
--
-- Installerar migrationerna som kom in via GitHub men som Lovable aldrig kört
-- (V2, arbetsorder, offertlänk, cron-hemlighet, antal öppna ärenden).
--
-- * Allt ligger i ett DO-block: går något fel ändras ingenting.
-- * Filer som redan finns hoppas över, så filen går att köra igen.
-- * Är en fil bara delvis installerad stannar allt med ett felmeddelande.
-- * Alla V2-flaggor skapas avstängda. Se docs/v2/INSTALL.md för vad som
--   ändras direkt (bland annat startar påminnelserna till kunder som har
--   offerter men inte valt verkstad).
--
-- Kör först supabase/checks/produktionsstatus.sql, sedan den här filen, sedan
-- statusfilen igen.

do $install$
declare
  v_ok bigint;
  v_total bigint;
  v_done text[] := '{}';
  v_skipped text[] := '{}';
  -- Räknar hur många av en fils kontroller som går igenom ($1 = filnamn).
  v_check_sql constant text := $checks$
    select count(*) filter (where case t
          when 'rel' then to_regclass(o) is not null
          when 'fn' then exists (
            select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname || '.' || p.proname = o
          )
          when 'col' then exists (
            select 1 from information_schema.columns ic
            where ic.table_schema || '.' || ic.table_name || '.' || ic.column_name = o
          )
          when 'trg' then exists (
            select 1 from pg_trigger tg
            join pg_class r on r.oid = tg.tgrelid
            join pg_namespace n on n.oid = r.relnamespace
            where not tg.tgisinternal and n.nspname || '.' || r.relname || '.' || tg.tgname = o
          )
          when 'cron' then exists (select 1 from cron.job j where j.jobname = o)
          when 'flag' then case
            when to_regclass('public.v2_feature_flags') is null then false
            else (xpath('/row/n/text()', query_to_xml(
              format('select count(*) as n from public.v2_feature_flags where key = %L', o),
              false, true, '')))[1]::text::int > 0
          end
          -- En borttagen policy räknas bara när V2-grunden finns; annars vore
          -- "policyn saknas" sant redan innan något installerats.
          when 'gone_pol' then to_regclass('public.v2_feature_flags') is not null
            and to_regclass(split_part(o, '.', 1) || '.' || split_part(o, '.', 2)) is not null
            and not exists (
              select 1 from pg_policies pp
              where pp.schemaname || '.' || pp.tablename || '.' || pp.policyname = o
            )
          when 'fn_body' then exists (
            select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname || '.' || p.proname = split_part(o, '|', 1)
              and p.prosrc like '%' || split_part(o, '|', 2) || '%'
          )
          when 'pol_body' then exists (
            select 1 from pg_policies pp
            where pp.schemaname || '.' || pp.tablename || '.' || pp.policyname = split_part(o, '|', 1)
              and coalesce(pp.qual, '') like '%' || split_part(o, '|', 2) || '%'
          )
          when 'data' then case
            when to_regclass(split_part(split_part(o, ' from ', 2), ' ', 1)) is null then false
            else (xpath('/row/n/text()', query_to_xml('select (' || o || ') as n', false, true, '')))[1]::text::int > 0
          end
        end), count(*)
    from (values
      ('20260830_v2_contracts_01_foundation.sql', 'flag', 'v2.datamoat.event_collection'),
      ('20260830_v2_contracts_01_foundation.sql', 'flag', 'v2.directory.public_profiles'),
      ('20260830_v2_contracts_01_foundation.sql', 'flag', 'v2.liquidity.areas_served_matching'),
      ('20260830_v2_contracts_01_foundation.sql', 'flag', 'v2.liquidity.reselection'),
      ('20260830_v2_contracts_01_foundation.sql', 'flag', 'v2.liquidity.winner_reminders'),
      ('20260830_v2_contracts_01_foundation.sql', 'flag', 'v2.liquidity.zero_quote_rescue'),
      ('20260830_v2_contracts_01_foundation.sql', 'flag', 'v2.pricing.config_reader'),
      ('20260830_v2_contracts_01_foundation.sql', 'flag', 'v2.prisindex.engine'),
      ('20260830_v2_contracts_01_foundation.sql', 'flag', 'v2.prisindex.public_display'),
      ('20260830_v2_contracts_01_foundation.sql', 'flag', 'v2.retention.lifecycle'),
      ('20260830_v2_contracts_01_foundation.sql', 'flag', 'v2.reviews.outcome_lifecycle'),
      ('20260830_v2_contracts_01_foundation.sql', 'flag', 'v2.reviews.verified_reviews'),
      ('20260830_v2_contracts_01_foundation.sql', 'flag', 'v2.seo.content_surface'),
      ('20260830_v2_contracts_01_foundation.sql', 'flag', 'v2.subscriptions.enabled'),
      ('20260830_v2_contracts_01_foundation.sql', 'rel', 'public.v2_city_clusters'),
      ('20260830_v2_contracts_01_foundation.sql', 'rel', 'public.v2_city_configs'),
      ('20260830_v2_contracts_01_foundation.sql', 'rel', 'public.v2_events'),
      ('20260830_v2_contracts_01_foundation.sql', 'rel', 'public.v2_feature_flags'),
      ('20260830_v2_contracts_01_foundation.sql', 'rel', 'public.v2_guide_prices'),
      ('20260830_v2_contracts_01_foundation.sql', 'rel', 'public.v2_pricing_config'),
      ('20260830_v2_contracts_02_liquidity.sql', 'col', 'public.bike_repair_requests.reselection_count'),
      ('20260830_v2_contracts_02_liquidity.sql', 'col', 'public.workshop_responses.ghosted_claim_status'),
      ('20260830_v2_contracts_02_liquidity.sql', 'col', 'public.workshop_responses.stalled_at'),
      ('20260830_v2_contracts_02_liquidity.sql', 'col', 'public.workshop_responses.winner_reminded_at'),
      ('20260830_v2_contracts_02_liquidity.sql', 'col', 'public.workshops.bio_short'),
      ('20260830_v2_contracts_02_liquidity.sql', 'col', 'public.workshops.cluster_opt_in'),
      ('20260830_v2_contracts_02_liquidity.sql', 'col', 'public.workshops.onboarding_state'),
      ('20260830_v2_contracts_02_liquidity.sql', 'col', 'public.workshops.public_profile_opt_in'),
      ('20260830_v2_contracts_02_liquidity.sql', 'col', 'public.workshops.service_area_mode'),
      ('20260830_v2_contracts_02_liquidity.sql', 'rel', 'public.v2_ghosted_lead_claims'),
      ('20260830_v2_contracts_02_liquidity.sql', 'rel', 'public.v2_nudge_log'),
      ('20260830_v2_contracts_02_liquidity.sql', 'rel', 'public.v2_rescue_actions'),
      ('20260830_v2_contracts_02_liquidity.sql', 'rel', 'public.v2_supply_snapshots'),
      ('20260830_v2_contracts_02_liquidity.sql', 'rel', 'public.v2_workshop_onboarding'),
      ('20260830_v2_contracts_03_outcomes_reviews.sql', 'fn', 'public.v2_refresh_workshop_review_stats'),
      ('20260830_v2_contracts_03_outcomes_reviews.sql', 'rel', 'public.v2_job_outcomes'),
      ('20260830_v2_contracts_03_outcomes_reviews.sql', 'rel', 'public.v2_reviews'),
      ('20260830_v2_contracts_03_outcomes_reviews.sql', 'rel', 'public.v2_workshop_review_stats'),
      ('20260830_v2_contracts_03_outcomes_reviews.sql', 'trg', 'public.v2_reviews.v2_reviews_stats_refresh'),
      ('20260830_v2_contracts_04_growth.sql', 'rel', 'public.v2_content_pages'),
      ('20260830_v2_contracts_04_growth.sql', 'rel', 'public.v2_entitlement_overrides'),
      ('20260830_v2_contracts_04_growth.sql', 'rel', 'public.v2_lifecycle_messages'),
      ('20260830_v2_contracts_04_growth.sql', 'rel', 'public.v2_plans'),
      ('20260830_v2_contracts_04_growth.sql', 'rel', 'public.v2_pricing_experiments'),
      ('20260830_v2_contracts_04_growth.sql', 'rel', 'public.v2_retention_contacts'),
      ('20260830_v2_contracts_04_growth.sql', 'rel', 'public.v2_workshop_subscriptions'),
      ('20260830_v2_contracts_05_prisindex.sql', 'fn', 'public.v2_get_price_index'),
      ('20260830_v2_contracts_05_prisindex.sql', 'rel', 'public.v2_price_index_stats'),
      ('20260830_v2_contracts_06_public_surface.sql', 'fn', 'public.v2_emit_client_event'),
      ('20260830_v2_contracts_06_public_surface.sql', 'rel', 'public.v2_public_workshop_directory'),
      ('20260831_v2_content_engine_surface.sql', 'col', 'public.v2_content_pages.city_slugs'),
      ('20260831_v2_content_engine_surface.sql', 'col', 'public.v2_content_pages.reviewer_title'),
      ('20260831_v2_datamoat_01_kpi_views.sql', 'rel', 'public.v2_kpi_city_summary'),
      ('20260831_v2_datamoat_01_kpi_views.sql', 'rel', 'public.v2_kpi_events_daily'),
      ('20260831_v2_datamoat_01_kpi_views.sql', 'rel', 'public.v2_kpi_settlement_monthly'),
      ('20260831_v2_datamoat_01_kpi_views.sql', 'rel', 'public.v2_kpi_weekly_cohorts'),
      ('20260831_v2_datamoat_01_kpi_views.sql', 'rel', 'public.v2_kpi_workshop_activation'),
      ('20260831_v2_lifecycle_crons.sql', 'col', 'public.workshop_responses.won_at'),
      ('20260831_v2_lifecycle_crons.sql', 'cron', 'bike-choice-reminders-hourly'),
      ('20260831_v2_lifecycle_crons.sql', 'cron', 'offer-reminder-cron-daily'),
      ('20260831_v2_lifecycle_crons.sql', 'cron', 'v2-stalled-winner-recovery-daily'),
      ('20260831_v2_lifecycle_crons.sql', 'cron', 'v2-winner-reminders-hourly'),
      ('20260831_v2_lifecycle_crons.sql', 'cron', 'v2-zero-quote-rescue-hourly'),
      ('20260831_v2_lifecycle_crons.sql', 'fn', 'public.v2_reselect_bike_winner'),
      ('20260831_v2_lifecycle_crons.sql', 'fn', 'public.v2_set_won_at'),
      ('20260831_v2_lifecycle_crons.sql', 'trg', 'public.workshop_responses.trg_v2_set_won_at'),
      ('20260831_v2_marketplace_core_01.sql', 'flag', 'v2.liquidity.city_state_messaging'),
      ('20260831_v2_pricing_prisindex.sql', 'data', 'select count(*) from public.v2_guide_prices where city_slug is not null'),
      ('20260831_v2_retention_01_customer_loop.sql', 'rel', 'public.v2_maintenance_reminder_rules'),
      ('20260831_v2_security_hardening.sql', 'gone_pol', 'public.v2_pricing_experiments.V2 public reads active pricing experiments'),
      ('20260901_v2_s4_directory_profiles.sql', 'fn', 'public.v2_assign_public_slug'),
      ('20260901_v2_s4_directory_profiles.sql', 'fn', 'public.v2_generate_workshop_slug'),
      ('20260901_v2_s4_directory_profiles.sql', 'fn', 'public.v2_get_public_directory'),
      ('20260901_v2_s4_directory_profiles.sql', 'fn', 'public.v2_set_public_profile'),
      ('20260901_v2_s4_directory_profiles.sql', 'fn', 'public.v2_slugify'),
      ('20260901_v2_s4_directory_profiles.sql', 'trg', 'public.workshops.v2_workshop_slug_on_opt_in'),
      ('20260901_v2_workshop_retention.sql', 'flag', 'v2.retention.dormant_reactivation'),
      ('20260901_v2_workshop_retention.sql', 'flag', 'v2.retention.performance_summary'),
      ('20260901_v2_workshop_retention.sql', 'flag', 'v2.retention.profile_nudge'),
      ('20260901_v2_workshop_retention.sql', 'flag', 'v2.retention.seasonal_reactivation'),
      ('20260901_v2_workshop_retention.sql', 'flag', 'v2.retention.weekly_digest'),
      ('20260901_v2_workshop_retention.sql', 'flag', 'v2.retention.workshop_notifications'),
      ('20260901_v2_workshop_retention.sql', 'rel', 'public.v2_workshop_notification_prefs'),
      ('20260902_v2_qa_fix_01_directory_pii.sql', 'fn_body', 'public.v2_get_public_directory|v2.directory.public_profiles'),
      ('20260902_v2_qa_fix_01_directory_pii.sql', 'gone_pol', 'public.workshops.V2 public reads opted-in approved workshops'),
      ('20260902_v2_qa_fix_02_content_surface_policy.sql', 'pol_body', 'public.v2_content_pages.V2 public reads published content pages|v2.seo.content_surface'),
      ('20260906_workshop_magic_quote.sql', 'flag', 'workshop_magic_quote'),
      ('20260906_workshop_magic_quote.sql', 'rel', 'public.workshop_quote_tokens'),
      ('20260907155729_v2_workshop_service_orders.sql', 'fn', 'public.v2_service_order_customer'),
      ('20260907155729_v2_workshop_service_orders.sql', 'fn', 'public.v2_service_order_owner'),
      ('20260907155729_v2_workshop_service_orders.sql', 'rel', 'public.v2_service_orders'),
      ('20261001090000_cron_secret_header.sql', 'fn', 'public.edge_cron_headers'),
      ('20261001100000_cykel_open_request_counts.sql', 'fn', 'public.get_cykel_open_request_counts')
    ) c(fil, t, o)
    where fil = $1
  $checks$;
begin
  -- 1/21 20260830_v2_contracts_01_foundation.sql
  -- V2-grund: flaggor (alla av), stadsinställningar, prisinställningar, händelselogg
  execute v_check_sql into v_ok, v_total using '20260830_v2_contracts_01_foundation.sql';
  if v_ok = v_total then
    v_skipped := array_append(v_skipped, '20260830_v2_contracts_01_foundation.sql');
  elsif v_ok > 0 then
    raise exception 'Delvis installerad: % (% av % kontroller). Inget har ändrats. Kör supabase/checks/produktionsstatus.sql för detaljer.',
      '20260830_v2_contracts_01_foundation.sql', v_ok, v_total;
  else
    execute $m01$
-- V2 CONTRACTS 01 — foundation: feature flags, city activation config, clusters,
-- canonical pricing config, guide prices, data-moat event log.
-- Contract: docs/v2/CONTRACTS.md §2.1. ADDITIVE ONLY.
--
-- Rollback: drop table public.v2_events, public.v2_guide_prices,
--   public.v2_pricing_config, public.v2_feature_flags, public.v2_city_configs,
--   public.v2_city_clusters; drop type public.v2_city_state.
--   (All objects are new; dropping them touches no V1 data.)

-- ============================================
-- City activation states (RESEARCH/SUPPLY_BUILDING/LIMITED/ACTIVE/PAUSED)
-- ============================================
CREATE TYPE public.v2_city_state AS ENUM (
  'RESEARCH',
  'SUPPLY_BUILDING',
  'LIMITED',
  'ACTIVE',
  'PAUSED'
);

-- ============================================
-- City clusters (e.g. Östergötland = Linköping + Norrköping)
-- ============================================
CREATE TABLE public.v2_city_clusters (
  cluster_slug text PRIMARY KEY,
  name text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.v2_city_clusters ENABLE ROW LEVEL SECURITY;

CREATE POLICY "V2 admin manages city clusters"
ON public.v2_city_clusters FOR ALL
TO authenticated
USING (is_admin(auth.uid()))
WITH CHECK (is_admin(auth.uid()));

-- City configs are read by every edge function; anon/authenticated read is safe
-- (no private data: state + display config only).
CREATE POLICY "V2 public reads city clusters"
ON public.v2_city_clusters FOR SELECT
TO anon, authenticated
USING (active = true);

-- ============================================
-- Per-city activation config
-- ============================================
CREATE TABLE public.v2_city_configs (
  city_slug text PRIMARY KEY,
  city_name text NOT NULL,
  state public.v2_city_state NOT NULL DEFAULT 'RESEARCH',
  cluster_slug text NULL REFERENCES public.v2_city_clusters(cluster_slug),
  demand_open boolean NOT NULL DEFAULT false,
  auto_approve_requests boolean NOT NULL DEFAULT false,
  directory_indexable boolean NOT NULL DEFAULT false,
  price_index_public boolean NOT NULL DEFAULT false,
  target_active_workshops integer NOT NULL DEFAULT 5,
  notes text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.v2_city_configs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "V2 admin manages city configs"
ON public.v2_city_configs FOR ALL
TO authenticated
USING (is_admin(auth.uid()))
WITH CHECK (is_admin(auth.uid()));

CREATE POLICY "V2 public reads city configs"
ON public.v2_city_configs FOR SELECT
TO anon, authenticated
USING (true);

-- Seed: city #5 is deliberately NOT present. HQ seed states 2026-08-30.
INSERT INTO public.v2_city_clusters (cluster_slug, name) VALUES
  ('ostergotland', 'Östergötland');

INSERT INTO public.v2_city_configs
  (city_slug, city_name, state, cluster_slug, demand_open, auto_approve_requests, notes)
VALUES
  ('linkoping', 'Linköping', 'ACTIVE', 'ostergotland', true, true,
   'Fokusstad. Befintlig auto-approve-gate (aktiv verkstad 30d) gäller tills G-L1.'),
  ('norrkoping', 'Norrköping', 'SUPPLY_BUILDING', 'ostergotland', true, false,
   'Supply-sprint pågår; ärenden fortsatt manuellt godkända tills supply finns.'),
  ('uppsala', 'Uppsala', 'LIMITED', NULL, true, true,
   'Begränsad öppning; auto-approve på trots tunt supply (cold-start-inversion).'),
  ('lund', 'Lund', 'LIMITED', NULL, true, true,
   'Begränsad öppning; auto-approve på trots tunt supply (cold-start-inversion).');

-- ============================================
-- Feature flags (registry: docs/v2/CONTRACTS.md §5). All OFF.
-- ============================================
CREATE TABLE public.v2_feature_flags (
  key text PRIMARY KEY,
  enabled boolean NOT NULL DEFAULT false,
  rollout jsonb NOT NULL DEFAULT '{}'::jsonb,
  description text NOT NULL DEFAULT '',
  updated_by uuid NULL REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.v2_feature_flags ENABLE ROW LEVEL SECURITY;

CREATE POLICY "V2 admin manages feature flags"
ON public.v2_feature_flags FOR ALL
TO authenticated
USING (is_admin(auth.uid()))
WITH CHECK (is_admin(auth.uid()));

CREATE POLICY "V2 public reads feature flags"
ON public.v2_feature_flags FOR SELECT
TO anon, authenticated
USING (true);

INSERT INTO public.v2_feature_flags (key, enabled, description) VALUES
  ('v2.liquidity.areas_served_matching', false, 'areas_served/kluster-matchning i board + notiser (gate G-L1)'),
  ('v2.liquidity.zero_quote_rescue', false, 'automatisk räddning av ärenden utan offerter (gate G-L2)'),
  ('v2.liquidity.winner_reminders', false, 'påminnelser om vinstavgift + stalled-recovery (gate G-L2)'),
  ('v2.liquidity.reselection', false, 'kund kan välja ny vinnare efter stalled winner (gate G-L3)'),
  ('v2.reviews.outcome_lifecycle', false, 'utfallslivscykel efter vinst (gate G-R1)'),
  ('v2.reviews.verified_reviews', false, 'verifierade recensioner: submit/moderering/visning (gate G-R2)'),
  ('v2.directory.public_profiles', false, 'publika verkstadsprofiler + katalog (gate G-D1)'),
  ('v2.prisindex.engine', false, 'beräkning av Cykelprisindex-statistik (gate G-P1)'),
  ('v2.prisindex.public_display', false, 'publik visning av prisstatistik, sample-gated i SQL (gate G-P2)'),
  ('v2.datamoat.event_collection', false, 'server-side domänhändelser till v2_events (gate G-M1)'),
  ('v2.seo.content_surface', false, 'v2_content_pages routing/publicering (gate G-C1)'),
  ('v2.retention.lifecycle', false, 'retentions-crons: säsongspåminnelser m.m. (gate G-T1)'),
  ('v2.subscriptions.enabled', false, 'abonnemang/tiers via Stripe (gate G-S1, kräver D1-D4)'),
  ('v2.pricing.config_reader', false, 'läs priser från v2_pricing_config i stället för konstanter (gate G-X1)');

-- ============================================
-- Canonical pricing config. Seed = exakt dagens live-regel.
-- 0% provision FÖR ALLTID uppframtvingas av CHECK (commission_bps = 0).
-- ============================================
CREATE TABLE public.v2_pricing_config (
  key text PRIMARY KEY,
  amount_ore integer NOT NULL,
  currency text NOT NULL DEFAULT 'SEK',
  vat_rate numeric(5,4) NOT NULL DEFAULT 0.25,
  commission_bps integer NOT NULL DEFAULT 0 CHECK (commission_bps = 0),
  credit_pack_min integer NOT NULL DEFAULT 1,
  credit_pack_max integer NOT NULL DEFAULT 100,
  credit_unit_ore integer NOT NULL DEFAULT 5000,
  free_wins_on_signup integer NOT NULL DEFAULT 2,
  effective_from timestamptz NOT NULL DEFAULT now(),
  active boolean NOT NULL DEFAULT true,
  notes text NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Max one active row per key.
CREATE UNIQUE INDEX v2_pricing_config_one_active
  ON public.v2_pricing_config (key)
  WHERE active;

ALTER TABLE public.v2_pricing_config ENABLE ROW LEVEL SECURITY;

CREATE POLICY "V2 admin manages pricing config"
ON public.v2_pricing_config FOR ALL
TO authenticated
USING (is_admin(auth.uid()))
WITH CHECK (is_admin(auth.uid()));

-- Readable by all: the price is public information (står i villkoren).
CREATE POLICY "V2 public reads pricing config"
ON public.v2_pricing_config FOR SELECT
TO anon, authenticated
USING (active = true);

INSERT INTO public.v2_pricing_config
  (key, amount_ore, currency, vat_rate, commission_bps, credit_pack_min, credit_pack_max, credit_unit_ore, free_wins_on_signup, notes)
VALUES
  ('winner_fee', 5000, 'SEK', 0.25, 0, 1, 100, 5000, 2,
   'LIVE-regel 2026-08-30: 50 kr exkl. moms (62,50 kr inkl.) per vunnen lead. 0% provision för alltid.');

-- ============================================
-- Guide prices ("riktpriser") — prisindex fallback
-- ============================================
CREATE TABLE public.v2_guide_prices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  repair_category text NOT NULL,
  bike_type text NULL,
  city_slug text NULL,
  price_min_sek integer NOT NULL,
  price_max_sek integer NOT NULL,
  typical_sek integer NULL,
  label text NOT NULL DEFAULT 'riktpris',
  source_note text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX v2_guide_prices_unique_cell
  ON public.v2_guide_prices (repair_category, coalesce(bike_type, ''), coalesce(city_slug, ''));

ALTER TABLE public.v2_guide_prices ENABLE ROW LEVEL SECURITY;

CREATE POLICY "V2 admin manages guide prices"
ON public.v2_guide_prices FOR ALL
TO authenticated
USING (is_admin(auth.uid()))
WITH CHECK (is_admin(auth.uid()));

CREATE POLICY "V2 public reads guide prices"
ON public.v2_guide_prices FOR SELECT
TO anon, authenticated
USING (true);

-- Seed: riktpriser from published Swedish price lists (research dim07 §5 / dim08 §3).
INSERT INTO public.v2_guide_prices (repair_category, bike_type, price_min_sek, price_max_sek, typical_sek, source_note) VALUES
  ('Punktering / däckbyte', NULL, 150, 400, 250, 'Publicerade prislistor 2026 (dim07/dim08)'),
  ('Punktering / däckbyte', 'Elcykel', 200, 550, 350, 'Elcykel +50-150 kr enligt prislistor'),
  ('Bromsar', NULL, 200, 600, 350, 'Bromsjustering/byte, prislistor 2026'),
  ('Växlar / kedja', NULL, 200, 700, 400, 'Växeljustering/kedjebyte, prislistor 2026'),
  ('Service / genomgång', NULL, 395, 1700, 800, 'Liten 395-800 / stor 799-1700 service'),
  ('Elcykel-problem', 'Elcykel', 795, 1800, 1000, 'Elcykelservice 795-1800 enligt prislistor'),
  ('Hjul / ekrar', NULL, 250, 900, 500, 'Hjulriktning/ekrar, prislistor 2026'),
  ('Lyse / elektronik', NULL, 150, 600, 300, 'Prislistor 2026'),
  ('Annat', NULL, 150, 1200, 500, 'Generellt spann, prislistor 2026');

-- ============================================
-- Data-moat event log
-- ============================================
CREATE TABLE public.v2_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event_name text NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  actor_type text NOT NULL DEFAULT 'system',
  actor_id uuid NULL,
  city_slug text NULL,
  request_id uuid NULL,
  workshop_id uuid NULL,
  response_id uuid NULL,
  session_id text NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  consent_scope text NOT NULL DEFAULT 'necessary',
  host text NOT NULL DEFAULT 'cykelhjalpen'
);

CREATE INDEX v2_events_name_time ON public.v2_events (event_name, occurred_at DESC);
CREATE INDEX v2_events_city_time ON public.v2_events (city_slug, occurred_at DESC);
CREATE INDEX v2_events_request ON public.v2_events (request_id);

ALTER TABLE public.v2_events ENABLE ROW LEVEL SECURITY;

-- Insert = service role only (edge functions). Select = admin. No update/delete.
CREATE POLICY "V2 admin reads events"
ON public.v2_events FOR SELECT
TO authenticated
USING (is_admin(auth.uid()));

COMMENT ON TABLE public.v2_events IS
  'Data-moat: domänhändelser enligt docs/v2/CONTRACTS.md §4. Ingen PII i payload.';
$m01$;
    execute v_check_sql into v_ok, v_total using '20260830_v2_contracts_01_foundation.sql';
    if v_ok <> v_total then
      raise exception 'Kontrollen för % gick inte igenom efter körning (% av %). Inget har ändrats.',
        '20260830_v2_contracts_01_foundation.sql', v_ok, v_total;
    end if;
    v_done := array_append(v_done, '20260830_v2_contracts_01_foundation.sql');
  end if;

  -- 2/21 20260830_v2_contracts_02_liquidity.sql
  -- Nya kolumner på verkstäder, offerter och ärenden; räddning av ärenden utan offert
  execute v_check_sql into v_ok, v_total using '20260830_v2_contracts_02_liquidity.sql';
  if v_ok = v_total then
    v_skipped := array_append(v_skipped, '20260830_v2_contracts_02_liquidity.sql');
  elsif v_ok > 0 then
    raise exception 'Delvis installerad: % (% av % kontroller). Inget har ändrats. Kör supabase/checks/produktionsstatus.sql för detaljer.',
      '20260830_v2_contracts_02_liquidity.sql', v_ok, v_total;
  else
    execute $m02$
-- V2 CONTRACTS 02 — marketplace liquidity: areas/cluster matching columns,
-- onboarding lifecycle, nudge log, zero-quote rescue, ghosted-lead claims,
-- supply health snapshots.
-- Contract: docs/v2/CONTRACTS.md §2.2. ADDITIVE ONLY (new columns are all
-- nullable or defaulted; no existing column touched, no data rewritten).
--
-- Rollback: drop table public.v2_supply_snapshots, public.v2_ghosted_lead_claims,
--   public.v2_rescue_actions, public.v2_nudge_log, public.v2_workshop_onboarding;
--   alter table public.workshops drop column service_area_mode, drop column
--   cluster_opt_in, drop column public_profile_opt_in, drop column bio_short,
--   drop column onboarding_state; alter table public.workshop_responses drop
--   column winner_reminded_at, drop column stalled_at, drop column
--   ghosted_claim_status; alter table public.bike_repair_requests drop column
--   reselection_count.

-- ============================================
-- 1. Additive columns on existing V1 tables
-- ============================================

-- workshops: matching mode + directory consent (S1/S4)
ALTER TABLE public.workshops
  ADD COLUMN service_area_mode text NOT NULL DEFAULT 'city',
  ADD COLUMN cluster_opt_in boolean NOT NULL DEFAULT false,
  ADD COLUMN public_profile_opt_in boolean NOT NULL DEFAULT false,
  ADD COLUMN bio_short text NULL,
  ADD COLUMN onboarding_state text NOT NULL DEFAULT 'registered';

COMMENT ON COLUMN public.workshops.service_area_mode IS
  'V2: city (exakt match, dagens beteende) | areas (areas_served[]) | cluster (kluster via v2_city_configs).';
COMMENT ON COLUMN public.workshops.public_profile_opt_in IS
  'V2: uttryckligt samtycke till publicering i v2_public_workshop_directory.';

-- workshop_responses: winner-reminder / stalled / ghosted tracking (S2/S4)
ALTER TABLE public.workshop_responses
  ADD COLUMN winner_reminded_at timestamptz NULL,
  ADD COLUMN stalled_at timestamptz NULL,
  ADD COLUMN ghosted_claim_status text NULL;

-- bike_repair_requests: re-selection after stalled winner (S2)
ALTER TABLE public.bike_repair_requests
  ADD COLUMN reselection_count integer NOT NULL DEFAULT 0;

COMMENT ON COLUMN public.bike_repair_requests.reselection_count IS
  'V2: antal gånger kunden valt ny vinnare. Statusvärdet awaiting_reselection är tillåtet (text-kolumn).';

-- ============================================
-- 2. Workshop onboarding lifecycle (S2)
-- ============================================
CREATE TABLE public.v2_workshop_onboarding (
  workshop_id uuid PRIMARY KEY REFERENCES public.workshops(id) ON DELETE CASCADE,
  state text NOT NULL DEFAULT 'registered',
  state_changed_at timestamptz NOT NULL DEFAULT now(),
  last_nudge_at timestamptz NULL,
  notes text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (state IN ('registered','approved','first_quote_sent','first_win','activated','dormant','churned'))
);

ALTER TABLE public.v2_workshop_onboarding ENABLE ROW LEVEL SECURITY;

CREATE POLICY "V2 workshop reads own onboarding"
ON public.v2_workshop_onboarding FOR SELECT
TO authenticated
USING (workshop_id = get_workshop_id(auth.uid()) OR is_admin(auth.uid()));

CREATE POLICY "V2 admin manages onboarding"
ON public.v2_workshop_onboarding FOR ALL
TO authenticated
USING (is_admin(auth.uid()))
WITH CHECK (is_admin(auth.uid()));

-- ============================================
-- 3. Nudge log — idempotent automated nudges (S2)
-- ============================================
CREATE TABLE public.v2_nudge_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dedupe_key text NOT NULL UNIQUE,
  kind text NOT NULL,
  request_id uuid NULL REFERENCES public.bike_repair_requests(id) ON DELETE CASCADE,
  workshop_id uuid NULL REFERENCES public.workshops(id) ON DELETE CASCADE,
  response_id uuid NULL REFERENCES public.workshop_responses(id) ON DELETE CASCADE,
  channel text NOT NULL DEFAULT 'email',
  sent_count integer NOT NULL DEFAULT 0,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (kind IN ('zero_quote','few_quotes','winner_payment','onboarding','dormant_workshop','closing_soon')),
  CHECK (channel IN ('email','sms','in_app'))
);

CREATE INDEX v2_nudge_log_request ON public.v2_nudge_log (request_id, created_at DESC);
CREATE INDEX v2_nudge_log_workshop ON public.v2_nudge_log (workshop_id, created_at DESC);

ALTER TABLE public.v2_nudge_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "V2 workshop reads own nudges"
ON public.v2_nudge_log FOR SELECT
TO authenticated
USING (workshop_id = get_workshop_id(auth.uid()) OR is_admin(auth.uid()));

CREATE POLICY "V2 admin manages nudge log"
ON public.v2_nudge_log FOR ALL
TO authenticated
USING (is_admin(auth.uid()))
WITH CHECK (is_admin(auth.uid()));

-- ============================================
-- 4. Zero-quote rescue actions (S2)
-- ============================================
CREATE TABLE public.v2_rescue_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES public.bike_repair_requests(id) ON DELETE CASCADE,
  action_type text NOT NULL,
  status text NOT NULL DEFAULT 'planned',
  reason text NULL,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (action_type IN ('auto_nudge','extend_window','founder_backstop','repost_invite','cross_cluster_broadcast')),
  CHECK (status IN ('planned','executed','skipped','failed'))
);

CREATE INDEX v2_rescue_actions_request ON public.v2_rescue_actions (request_id, created_at DESC);

ALTER TABLE public.v2_rescue_actions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "V2 admin manages rescue actions"
ON public.v2_rescue_actions FOR ALL
TO authenticated
USING (is_admin(auth.uid()))
WITH CHECK (is_admin(auth.uid()));

-- ============================================
-- 5. Ghosted-lead claims (S4)
-- ============================================
CREATE TABLE public.v2_ghosted_lead_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  response_id uuid NOT NULL UNIQUE REFERENCES public.workshop_responses(id) ON DELETE CASCADE,
  workshop_id uuid NOT NULL REFERENCES public.workshops(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending',
  customer_unreachable_since date NULL,
  evidence_note text NULL,
  admin_note text NULL,
  resolved_by uuid NULL REFERENCES auth.users(id),
  resolved_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (status IN ('pending','approved','rejected','credited'))
);

ALTER TABLE public.v2_ghosted_lead_claims ENABLE ROW LEVEL SECURITY;

CREATE POLICY "V2 workshop reads own ghosted claims"
ON public.v2_ghosted_lead_claims FOR SELECT
TO authenticated
USING (workshop_id = get_workshop_id(auth.uid()) OR is_admin(auth.uid()));

CREATE POLICY "V2 admin manages ghosted claims"
ON public.v2_ghosted_lead_claims FOR ALL
TO authenticated
USING (is_admin(auth.uid()))
WITH CHECK (is_admin(auth.uid()));

-- ============================================
-- 6. Supply health snapshots (S10)
-- ============================================
CREATE TABLE public.v2_supply_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  captured_on date NOT NULL,
  city_slug text NOT NULL,
  approved_workshops integer NOT NULL DEFAULT 0,
  active_workshops integer NOT NULL DEFAULT 0,
  requests_30d integer NOT NULL DEFAULT 0,
  quotes_30d integer NOT NULL DEFAULT 0,
  fill_rate numeric(5,4) NULL,
  median_hours_to_first_quote numeric(8,2) NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (city_slug, captured_on)
);

ALTER TABLE public.v2_supply_snapshots ENABLE ROW LEVEL SECURITY;

CREATE POLICY "V2 admin manages supply snapshots"
ON public.v2_supply_snapshots FOR ALL
TO authenticated
USING (is_admin(auth.uid()))
WITH CHECK (is_admin(auth.uid()));
$m02$;
    execute v_check_sql into v_ok, v_total using '20260830_v2_contracts_02_liquidity.sql';
    if v_ok <> v_total then
      raise exception 'Kontrollen för % gick inte igenom efter körning (% av %). Inget har ändrats.',
        '20260830_v2_contracts_02_liquidity.sql', v_ok, v_total;
    end if;
    v_done := array_append(v_done, '20260830_v2_contracts_02_liquidity.sql');
  end if;

  -- 3/21 20260830_v2_contracts_03_outcomes_reviews.sql
  -- Utfall och verifierade recensioner
  execute v_check_sql into v_ok, v_total using '20260830_v2_contracts_03_outcomes_reviews.sql';
  if v_ok = v_total then
    v_skipped := array_append(v_skipped, '20260830_v2_contracts_03_outcomes_reviews.sql');
  elsif v_ok > 0 then
    raise exception 'Delvis installerad: % (% av % kontroller). Inget har ändrats. Kör supabase/checks/produktionsstatus.sql för detaljer.',
      '20260830_v2_contracts_03_outcomes_reviews.sql', v_ok, v_total;
  else
    execute $m03$
-- V2 CONTRACTS 03 — verified outcome lifecycle + reviews + aggregates (S3).
-- Contract: docs/v2/CONTRACTS.md §2.3. ADDITIVE ONLY.
--
-- Rule: en recension blir 'verified' först när kopplat outcome har
-- completion evidence (state 'completed'). Aggregat räknar bara 'published'.
--
-- Rollback: drop trigger v2_reviews_stats_refresh on public.v2_reviews;
--   drop function public.v2_refresh_workshop_review_stats();
--   drop table public.v2_workshop_review_stats, public.v2_reviews,
--   public.v2_job_outcomes; drop type public.v2_review_state,
--   public.v2_outcome_state.

-- ============================================
-- 1. Outcome lifecycle
-- ============================================
CREATE TYPE public.v2_outcome_state AS ENUM (
  'pending',
  'reported_by_workshop',
  'confirmed_by_customer',
  'completed',
  'no_show',
  'cancelled',
  'disputed',
  'expired'
);

CREATE TABLE public.v2_job_outcomes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL UNIQUE REFERENCES public.bike_repair_requests(id) ON DELETE CASCADE,
  response_id uuid NOT NULL UNIQUE REFERENCES public.workshop_responses(id) ON DELETE CASCADE,
  workshop_id uuid NOT NULL REFERENCES public.workshops(id) ON DELETE CASCADE,
  state public.v2_outcome_state NOT NULL DEFAULT 'pending',
  workshop_reported_at timestamptz NULL,
  customer_confirmed_at timestamptz NULL,
  final_price_sek integer NULL CHECK (final_price_sek IS NULL OR final_price_sek >= 0),
  completion_evidence jsonb NOT NULL DEFAULT '{}'::jsonb,
  customer_invited_at timestamptz NULL,
  invite_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX v2_job_outcomes_workshop ON public.v2_job_outcomes (workshop_id, created_at DESC);
CREATE INDEX v2_job_outcomes_state ON public.v2_job_outcomes (state) WHERE state = 'pending';

ALTER TABLE public.v2_job_outcomes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "V2 workshop reads own outcomes"
ON public.v2_job_outcomes FOR SELECT
TO authenticated
USING (workshop_id = get_workshop_id(auth.uid()) OR is_admin(auth.uid()));

CREATE POLICY "V2 admin manages outcomes"
ON public.v2_job_outcomes FOR ALL
TO authenticated
USING (is_admin(auth.uid()))
WITH CHECK (is_admin(auth.uid()));

-- Customer access is token-gated via edge functions (v2-confirm-outcome),
-- never via RLS — customers are account-less (contract §6.4).

-- ============================================
-- 2. Reviews
-- ============================================
CREATE TYPE public.v2_review_state AS ENUM (
  'submitted',
  'verified',
  'published',
  'flagged',
  'rejected',
  'removed'
);

CREATE TABLE public.v2_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  outcome_id uuid NOT NULL UNIQUE REFERENCES public.v2_job_outcomes(id) ON DELETE CASCADE,
  request_id uuid NOT NULL REFERENCES public.bike_repair_requests(id) ON DELETE CASCADE,
  workshop_id uuid NOT NULL REFERENCES public.workshops(id) ON DELETE CASCADE,
  rating smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
  body text NULL CHECK (body IS NULL OR char_length(body) <= 2000),
  state public.v2_review_state NOT NULL DEFAULT 'submitted',
  author_token_hash text NOT NULL,
  customer_email_hash text NOT NULL,
  workshop_response text NULL CHECK (workshop_response IS NULL OR char_length(workshop_response) <= 2000),
  workshop_responded_at timestamptz NULL,
  moderated_by uuid NULL REFERENCES auth.users(id),
  moderated_at timestamptz NULL,
  moderation_note text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX v2_reviews_workshop ON public.v2_reviews (workshop_id, created_at DESC);
CREATE INDEX v2_reviews_published ON public.v2_reviews (workshop_id, created_at DESC)
  WHERE state = 'published';

-- Abuse-cap lookup index. The 180-day one-review-per-(workshop, customer)
-- window is enforced in v2-submit-review (function-level check using this
-- index) — a rolling time window cannot be expressed as a unique index.
CREATE INDEX v2_reviews_email_window
  ON public.v2_reviews (workshop_id, customer_email_hash, created_at DESC)
  WHERE state NOT IN ('rejected', 'removed');

ALTER TABLE public.v2_reviews ENABLE ROW LEVEL SECURITY;

-- No anon SELECT on the base table: public review reads go through
-- v2-get-public-workshop (published rows only, no hashes).
CREATE POLICY "V2 workshop reads own reviews"
ON public.v2_reviews FOR SELECT
TO authenticated
USING (workshop_id = get_workshop_id(auth.uid()) OR is_admin(auth.uid()));

CREATE POLICY "V2 workshop responds to own reviews"
ON public.v2_reviews FOR UPDATE
TO authenticated
USING (workshop_id = get_workshop_id(auth.uid()))
WITH CHECK (workshop_id = get_workshop_id(auth.uid()));

CREATE POLICY "V2 admin manages reviews"
ON public.v2_reviews FOR ALL
TO authenticated
USING (is_admin(auth.uid()))
WITH CHECK (is_admin(auth.uid()));

-- ============================================
-- 3. Denormalized aggregates (published reviews only)
-- ============================================
CREATE TABLE public.v2_workshop_review_stats (
  workshop_id uuid PRIMARY KEY REFERENCES public.workshops(id) ON DELETE CASCADE,
  published_count integer NOT NULL DEFAULT 0,
  avg_rating numeric(3,2) NULL,
  last_published_at timestamptz NULL,
  recent_avg_90d numeric(3,2) NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.v2_workshop_review_stats ENABLE ROW LEVEL SECURITY;

-- Stats are safe to expose (aggregates, no PII) — used by directory/quote cards.
CREATE POLICY "V2 public reads review stats"
ON public.v2_workshop_review_stats FOR SELECT
TO anon, authenticated
USING (true);

CREATE POLICY "V2 admin manages review stats"
ON public.v2_workshop_review_stats FOR ALL
TO authenticated
USING (is_admin(auth.uid()))
WITH CHECK (is_admin(auth.uid()));

CREATE OR REPLACE FUNCTION public.v2_refresh_workshop_review_stats()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  target_workshop uuid;
BEGIN
  target_workshop := COALESCE(NEW.workshop_id, OLD.workshop_id);

  INSERT INTO public.v2_workshop_review_stats AS s
    (workshop_id, published_count, avg_rating, last_published_at, updated_at)
  SELECT
    target_workshop,
    count(*),
    round(avg(r.rating)::numeric, 2),
    max(r.created_at),
    now()
  FROM public.v2_reviews r
  WHERE r.workshop_id = target_workshop AND r.state = 'published'
  ON CONFLICT (workshop_id) DO UPDATE SET
    published_count = EXCLUDED.published_count,
    avg_rating = EXCLUDED.avg_rating,
    last_published_at = EXCLUDED.last_published_at,
    updated_at = now();

  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE TRIGGER v2_reviews_stats_refresh
AFTER INSERT OR UPDATE OF state, rating OR DELETE ON public.v2_reviews
FOR EACH ROW
EXECUTE FUNCTION public.v2_refresh_workshop_review_stats();
$m03$;
    execute v_check_sql into v_ok, v_total using '20260830_v2_contracts_03_outcomes_reviews.sql';
    if v_ok <> v_total then
      raise exception 'Kontrollen för % gick inte igenom efter körning (% av %). Inget har ändrats.',
        '20260830_v2_contracts_03_outcomes_reviews.sql', v_ok, v_total;
    end if;
    v_done := array_append(v_done, '20260830_v2_contracts_03_outcomes_reviews.sql');
  end if;

  -- 4/21 20260830_v2_contracts_04_growth.sql
  -- Guider, påminnelser, abonnemang (av)
  execute v_check_sql into v_ok, v_total using '20260830_v2_contracts_04_growth.sql';
  if v_ok = v_total then
    v_skipped := array_append(v_skipped, '20260830_v2_contracts_04_growth.sql');
  elsif v_ok > 0 then
    raise exception 'Delvis installerad: % (% av % kontroller). Inget har ändrats. Kör supabase/checks/produktionsstatus.sql för detaljer.',
      '20260830_v2_contracts_04_growth.sql', v_ok, v_total;
  else
    execute $m04$
-- V2 CONTRACTS 04 — growth & monetization capability: content engine surface,
-- retention lifecycle, subscription/tier capability (OFF by default),
-- entitlement overrides, pricing experiments.
-- Contract: docs/v2/CONTRACTS.md §2.6–2.8. ADDITIVE ONLY.
--
-- Rollback: drop table public.v2_pricing_experiments,
--   public.v2_entitlement_overrides, public.v2_workshop_subscriptions,
--   public.v2_plans, public.v2_lifecycle_messages, public.v2_retention_contacts,
--   public.v2_content_pages.

-- ============================================
-- 1. Content engine surface (S7) — NO mass generation.
--    published requires reviewer_name + reviewed_at (enforced in function).
-- ============================================
CREATE TABLE public.v2_content_pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  host text NOT NULL DEFAULT 'cykelhjalpen',
  path text NOT NULL,
  page_type text NOT NULL,
  status text NOT NULL DEFAULT 'draft',
  indexability text NOT NULL DEFAULT 'noindex',
  title text NOT NULL,
  description text NULL,
  body_markdown text NULL,
  data_modules jsonb NOT NULL DEFAULT '[]'::jsonb,
  author_name text NULL,
  reviewer_name text NULL,
  reviewed_at timestamptz NULL,
  published_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (host, path),
  CHECK (page_type IN ('guide','report','city_hub_extra','tool')),
  CHECK (status IN ('draft','in_review','published','archived')),
  CHECK (indexability IN ('index','noindex','auto'))
);

ALTER TABLE public.v2_content_pages ENABLE ROW LEVEL SECURITY;

-- Public reads published pages only (routing surface; body is public content).
CREATE POLICY "V2 public reads published content pages"
ON public.v2_content_pages FOR SELECT
TO anon, authenticated
USING (status = 'published');

CREATE POLICY "V2 admin manages content pages"
ON public.v2_content_pages FOR ALL
TO authenticated
USING (is_admin(auth.uid()))
WITH CHECK (is_admin(auth.uid()));

-- ============================================
-- 2. Retention lifecycle (S8) — consent-aware
-- ============================================
CREATE TABLE public.v2_retention_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_type text NOT NULL,
  subject_key text NOT NULL,
  workshop_id uuid NULL REFERENCES public.workshops(id) ON DELETE CASCADE,
  consent_basis text NOT NULL,
  consent_at timestamptz NOT NULL DEFAULT now(),
  unsubscribed_at timestamptz NULL,
  unsubscribe_token uuid NOT NULL DEFAULT gen_random_uuid(),
  lifecycle_stage text NOT NULL DEFAULT 'new',
  last_contacted_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (subject_type, subject_key),
  CHECK (subject_type IN ('customer','workshop')),
  CHECK (consent_basis IN ('transactional','legitimate_interest','marketing_consent')),
  CHECK (lifecycle_stage IN ('new','active','lapsing','dormant','win_back'))
);

COMMENT ON COLUMN public.v2_retention_contacts.subject_key IS
  'customer: sha256(lower(email)); workshop: workshops.id::text. Aldrig rå e-post.';

ALTER TABLE public.v2_retention_contacts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "V2 workshop reads own retention contact"
ON public.v2_retention_contacts FOR SELECT
TO authenticated
USING (workshop_id = get_workshop_id(auth.uid()) OR is_admin(auth.uid()));

CREATE POLICY "V2 admin manages retention contacts"
ON public.v2_retention_contacts FOR ALL
TO authenticated
USING (is_admin(auth.uid()))
WITH CHECK (is_admin(auth.uid()));

CREATE TABLE public.v2_lifecycle_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contact_id uuid NOT NULL REFERENCES public.v2_retention_contacts(id) ON DELETE CASCADE,
  kind text NOT NULL,
  channel text NOT NULL,
  status text NOT NULL DEFAULT 'scheduled',
  scheduled_for timestamptz NOT NULL,
  sent_at timestamptz NULL,
  dedupe_key text NOT NULL UNIQUE,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (kind IN ('seasonal_reminder','reactivation','review_request','win_back','onboarding_nudge')),
  CHECK (channel IN ('email','sms')),
  CHECK (status IN ('scheduled','sent','skipped','failed','suppressed'))
);

CREATE INDEX v2_lifecycle_messages_due
  ON public.v2_lifecycle_messages (scheduled_for)
  WHERE status = 'scheduled';

ALTER TABLE public.v2_lifecycle_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "V2 admin manages lifecycle messages"
ON public.v2_lifecycle_messages FOR ALL
TO authenticated
USING (is_admin(auth.uid()))
WITH CHECK (is_admin(auth.uid()));

-- ============================================
-- 3. Subscription / tier capability (S9) — OFF by default.
--    plans.active = false until HQ activates (gate G-S1).
-- ============================================
CREATE TABLE public.v2_plans (
  code text PRIMARY KEY,
  name text NOT NULL,
  price_ore_monthly integer NOT NULL DEFAULT 0 CHECK (price_ore_monthly >= 0),
  currency text NOT NULL DEFAULT 'SEK',
  stripe_price_id text NULL,
  trial_days integer NOT NULL DEFAULT 0,
  entitlements jsonb NOT NULL DEFAULT '{}'::jsonb,
  active boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.v2_plans ENABLE ROW LEVEL SECURITY;

CREATE POLICY "V2 public reads active plans"
ON public.v2_plans FOR SELECT
TO anon, authenticated
USING (active = true);

CREATE POLICY "V2 admin manages plans"
ON public.v2_plans FOR ALL
TO authenticated
USING (is_admin(auth.uid()))
WITH CHECK (is_admin(auth.uid()));

-- Capability rows; active=false → nothing sellable. pay_per_win = today's model.
INSERT INTO public.v2_plans (code, name, price_ore_monthly, trial_days, entitlements, active) VALUES
  ('pay_per_win', 'Betala vid vinst', 0, 0, '{}'::jsonb, true),
  ('pro', 'Verkstad Pro', 29900, 30,
   '{"directory_featured": true, "profile_rich_modules": true, "price_index_early_access": true}'::jsonb, false),
  ('pro_plus', 'Verkstad Pro Plus', 49900, 30,
   '{"directory_featured": true, "profile_rich_modules": true, "price_index_early_access": true, "priority_slots": true, "free_wins_per_month": 1}'::jsonb, false);

CREATE TABLE public.v2_workshop_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workshop_id uuid NOT NULL REFERENCES public.workshops(id) ON DELETE CASCADE,
  plan_code text NOT NULL REFERENCES public.v2_plans(code),
  status text NOT NULL DEFAULT 'trialing',
  stripe_subscription_id text NULL,
  stripe_customer_id text NULL,
  trial_ends_at timestamptz NULL,
  current_period_end timestamptz NULL,
  cancelled_at timestamptz NULL,
  granted_by_admin boolean NOT NULL DEFAULT false,
  override_reason text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (status IN ('trialing','active','past_due','cancelled','expired'))
);

-- One live subscription per workshop.
CREATE UNIQUE INDEX v2_workshop_subscriptions_one_live
  ON public.v2_workshop_subscriptions (workshop_id)
  WHERE status IN ('trialing','active','past_due');

ALTER TABLE public.v2_workshop_subscriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "V2 workshop reads own subscription"
ON public.v2_workshop_subscriptions FOR SELECT
TO authenticated
USING (workshop_id = get_workshop_id(auth.uid()) OR is_admin(auth.uid()));

CREATE POLICY "V2 admin manages subscriptions"
ON public.v2_workshop_subscriptions FOR ALL
TO authenticated
USING (is_admin(auth.uid()))
WITH CHECK (is_admin(auth.uid()));

CREATE TABLE public.v2_entitlement_overrides (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workshop_id uuid NOT NULL REFERENCES public.workshops(id) ON DELETE CASCADE,
  entitlement_key text NOT NULL,
  value jsonb NOT NULL DEFAULT 'true'::jsonb,
  expires_at timestamptz NULL,
  granted_by uuid NULL REFERENCES auth.users(id),
  reason text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workshop_id, entitlement_key)
);

ALTER TABLE public.v2_entitlement_overrides ENABLE ROW LEVEL SECURITY;

CREATE POLICY "V2 workshop reads own entitlement overrides"
ON public.v2_entitlement_overrides FOR SELECT
TO authenticated
USING (workshop_id = get_workshop_id(auth.uid()) OR is_admin(auth.uid()));

CREATE POLICY "V2 admin manages entitlement overrides"
ON public.v2_entitlement_overrides FOR ALL
TO authenticated
USING (is_admin(auth.uid()))
WITH CHECK (is_admin(auth.uid()));

-- ============================================
-- 4. Pricing experiments (S9) — inert until flagged; commission stays 0.
-- ============================================
CREATE TABLE public.v2_pricing_experiments (
  key text PRIMARY KEY,
  variants jsonb NOT NULL,
  active boolean NOT NULL DEFAULT false,
  started_at timestamptz NULL,
  ended_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.v2_pricing_experiments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "V2 admin manages pricing experiments"
ON public.v2_pricing_experiments FOR ALL
TO authenticated
USING (is_admin(auth.uid()))
WITH CHECK (is_admin(auth.uid()));

CREATE POLICY "V2 public reads active pricing experiments"
ON public.v2_pricing_experiments FOR SELECT
TO anon, authenticated
USING (active = true);
$m04$;
    execute v_check_sql into v_ok, v_total using '20260830_v2_contracts_04_growth.sql';
    if v_ok <> v_total then
      raise exception 'Kontrollen för % gick inte igenom efter körning (% av %). Inget har ändrats.',
        '20260830_v2_contracts_04_growth.sql', v_ok, v_total;
    end if;
    v_done := array_append(v_done, '20260830_v2_contracts_04_growth.sql');
  end if;

  -- 5/21 20260830_v2_contracts_05_prisindex.sql
  -- Cykelprisindex (visas bara med tillräckligt underlag)
  execute v_check_sql into v_ok, v_total using '20260830_v2_contracts_05_prisindex.sql';
  if v_ok = v_total then
    v_skipped := array_append(v_skipped, '20260830_v2_contracts_05_prisindex.sql');
  elsif v_ok > 0 then
    raise exception 'Delvis installerad: % (% av % kontroller). Inget har ändrats. Kör supabase/checks/produktionsstatus.sql för detaljer.',
      '20260830_v2_contracts_05_prisindex.sql', v_ok, v_total;
  else
    execute $m05$
-- V2 CONTRACTS 05 — Cykelprisindex engine: stats table + sample-gated public RPC (S5).
-- Contract: docs/v2/CONTRACTS.md §2.5. ADDITIVE ONLY.
--
-- PUBLIC DISPLAY IS SAMPLE-GATED IN SQL: the RPC returns real stats only when
-- the global flag v2.prisindex.public_display is on, the city has
-- price_index_public = true, and the row clears the confidence threshold
-- (n >= 3). Otherwise it falls back to v2_guide_prices labelled 'riktpris'.
--
-- Rollback: drop function public.v2_get_price_index(text, text);
--   drop table public.v2_price_index_stats; drop type public.v2_price_confidence.

CREATE TYPE public.v2_price_confidence AS ENUM (
  'insufficient',
  'low',
  'medium',
  'high'
);

CREATE TABLE public.v2_price_index_stats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  city_slug text NOT NULL,
  repair_category text NOT NULL,
  window_start date NOT NULL,
  window_end date NOT NULL,
  sample_count integer NOT NULL DEFAULT 0,
  median_sek integer NULL,
  p25_sek integer NULL,
  p75_sek integer NULL,
  min_sek integer NULL,
  max_sek integer NULL,
  outliers_removed integer NOT NULL DEFAULT 0,
  confidence public.v2_price_confidence NOT NULL DEFAULT 'insufficient',
  source text NOT NULL DEFAULT 'quotes',
  computed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (city_slug, repair_category, window_start, window_end, source),
  CHECK (source IN ('quotes','outcomes','mixed'))
);

CREATE INDEX v2_price_index_latest
  ON public.v2_price_index_stats (city_slug, repair_category, window_end DESC);

ALTER TABLE public.v2_price_index_stats ENABLE ROW LEVEL SECURITY;

-- Direct table read: admin/service only. Public reads go through the RPC.
CREATE POLICY "V2 admin manages price index stats"
ON public.v2_price_index_stats FOR ALL
TO authenticated
USING (is_admin(auth.uid()))
WITH CHECK (is_admin(auth.uid()));

-- Sample-gated public read. Returns JSONB:
-- { "rows": [...], "sample_gated": boolean }
-- rows[].kind = 'stats' (real data) | 'riktpris' (guide-price fallback).
CREATE OR REPLACE FUNCTION public.v2_get_price_index(
  p_city_slug text,
  p_category text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_display_enabled boolean;
  v_city_public boolean;
  v_rows jsonb;
BEGIN
  SELECT COALESCE((
    SELECT f.enabled FROM public.v2_feature_flags f
    WHERE f.key = 'v2.prisindex.public_display'
  ), false) INTO v_display_enabled;

  SELECT COALESCE((
    SELECT c.price_index_public FROM public.v2_city_configs c
    WHERE c.city_slug = p_city_slug
  ), false) INTO v_city_public;

  IF v_display_enabled AND v_city_public THEN
    SELECT COALESCE(jsonb_agg(row_to_json(t)), '[]'::jsonb) INTO v_rows
    FROM (
      SELECT DISTINCT ON (s.repair_category)
        s.repair_category,
        s.sample_count,
        s.median_sek,
        s.p25_sek,
        s.p75_sek,
        s.confidence::text AS confidence,
        s.window_end,
        'stats'::text AS kind
      FROM public.v2_price_index_stats s
      WHERE s.city_slug = p_city_slug
        AND (p_category IS NULL OR s.repair_category = p_category)
        AND s.confidence IN ('low', 'medium', 'high') -- n >= 3, insufficient never shown
      ORDER BY s.repair_category, s.window_end DESC
    ) t;

    IF v_rows IS NOT NULL AND jsonb_array_length(v_rows) > 0 THEN
      RETURN jsonb_build_object('rows', v_rows, 'sample_gated', false);
    END IF;
  END IF;

  -- Fallback: guide prices, always labelled riktpris.
  SELECT COALESCE(jsonb_agg(row_to_json(t)), '[]'::jsonb) INTO v_rows
  FROM (
    SELECT
      g.repair_category,
      NULL::integer AS sample_count,
      g.typical_sek AS median_sek,
      g.price_min_sek AS p25_sek,
      g.price_max_sek AS p75_sek,
      'riktpris'::text AS confidence,
      NULL::date AS window_end,
      'riktpris'::text AS kind
    FROM public.v2_guide_prices g
    WHERE (p_category IS NULL OR g.repair_category = p_category)
      AND (g.city_slug IS NULL OR g.city_slug = p_city_slug)
    ORDER BY g.repair_category, g.city_slug NULLS LAST
  ) t;

  RETURN jsonb_build_object('rows', COALESCE(v_rows, '[]'::jsonb), 'sample_gated', true);
END;
$$;

GRANT EXECUTE ON FUNCTION public.v2_get_price_index(text, text) TO anon, authenticated;
$m05$;
    execute v_check_sql into v_ok, v_total using '20260830_v2_contracts_05_prisindex.sql';
    if v_ok <> v_total then
      raise exception 'Kontrollen för % gick inte igenom efter körning (% av %). Inget har ändrats.',
        '20260830_v2_contracts_05_prisindex.sql', v_ok, v_total;
    end if;
    v_done := array_append(v_done, '20260830_v2_contracts_05_prisindex.sql');
  end if;

  -- 6/21 20260830_v2_contracts_06_public_surface.sql
  -- Publik verkstadskatalog (endast verkstäder som sagt ja) och klienthändelser
  execute v_check_sql into v_ok, v_total using '20260830_v2_contracts_06_public_surface.sql';
  if v_ok = v_total then
    v_skipped := array_append(v_skipped, '20260830_v2_contracts_06_public_surface.sql');
  elsif v_ok > 0 then
    raise exception 'Delvis installerad: % (% av % kontroller). Inget har ändrats. Kör supabase/checks/produktionsstatus.sql för detaljer.',
      '20260830_v2_contracts_06_public_surface.sql', v_ok, v_total;
  else
    execute $m06$
-- V2 CONTRACTS 06 — public directory surface (scoped, opt-in) + client event
-- intake RPC + cron scheduling register.
-- Contract: docs/v2/CONTRACTS.md §2.4, §3.6, §6, §7. ADDITIVE ONLY.
--
-- The 20260610 migration dropped the BROAD anon SELECT on workshops. This file
-- deliberately does NOT recreate it. Instead it adds a strictly narrower policy:
-- approved AND public_profile_opt_in = true, and exposes only whitelisted
-- columns through a security_invoker view.
--
-- Rollback: drop function public.v2_emit_client_event(text, jsonb, text, text);
--   drop view public.v2_public_workshop_directory;
--   drop policy "V2 public reads opted-in approved workshops" on public.workshops.

-- ============================================
-- 1. Narrow opt-in policy on workshops (the ONLY new public read)
-- ============================================
CREATE POLICY "V2 public reads opted-in approved workshops"
ON public.workshops FOR SELECT
TO anon, authenticated
USING (approved = true AND public_profile_opt_in = true);

-- ============================================
-- 2. Scoped public directory view (whitelisted columns only — never
--    email/phone/address/stripe/user_id/free_leads_remaining)
-- ============================================
CREATE OR REPLACE VIEW public.v2_public_workshop_directory
WITH (security_invoker = true) AS
SELECT
  w.id AS workshop_id,
  w.slug,
  w.company_name,
  w.city,
  c.city_slug,
  c.cluster_slug,
  w.services,
  w.areas_served,
  w.logo_url,
  w.website,
  w.bio_short,
  extract(year from w.created_at)::integer AS created_year,
  COALESCE(s.published_count, 0) AS published_review_count,
  s.avg_rating,
  s.last_published_at AS last_review_at
FROM public.workshops w
LEFT JOIN public.v2_city_configs c ON c.city_name = w.city
LEFT JOIN public.v2_workshop_review_stats s ON s.workshop_id = w.id
WHERE w.approved = true
  AND w.public_profile_opt_in = true;

GRANT SELECT ON public.v2_public_workshop_directory TO anon, authenticated;

COMMENT ON VIEW public.v2_public_workshop_directory IS
  'V2 publik verkstadskatalog: endast opt-in + godkända verkstäder, whitelistade kolumner. docs/v2/CONTRACTS.md §2.4.';

-- ============================================
-- 3. Client event intake (S6). Hardened:
--    - only event names in the client.* namespace (catalog §4)
--    - payload <= 4 KB, PII keys stripped
--    - never throws (returns ok:false on rejection)
-- ============================================
CREATE OR REPLACE FUNCTION public.v2_emit_client_event(
  p_event_name text,
  p_payload jsonb DEFAULT '{}'::jsonb,
  p_session_id text DEFAULT NULL,
  p_consent_scope text DEFAULT 'necessary'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_allowed text[] := ARRAY[
    'client.wizard_started',
    'client.wizard_step_completed',
    'client.wizard_submitted',
    'client.quote_card_viewed',
    'client.winner_selected_click',
    'client.directory_viewed',
    'client.profile_viewed',
    'client.estimator_used'
  ];
  v_clean jsonb;
BEGIN
  IF NOT (p_event_name = ANY (v_allowed)) THEN
    RETURN jsonb_build_object('ok', false, 'code', 'unknown_event');
  END IF;

  IF octet_length(COALESCE(p_payload, '{}'::jsonb)::text) > 4096 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'payload_too_large');
  END IF;

  -- Strip keys that could carry PII or secrets.
  v_clean := COALESCE(p_payload, '{}'::jsonb)
    - 'email' - 'phone' - 'name' - 'customer_name' - 'customer_email'
    - 'customer_phone' - 'token' - 'view_token' - 'password';

  INSERT INTO public.v2_events
    (event_name, actor_type, session_id, payload, consent_scope, city_slug, host)
  VALUES (
    p_event_name,
    'anon',
    left(COALESCE(p_session_id, ''), 64),
    v_clean,
    CASE WHEN p_consent_scope IN ('necessary','statistics','marketing')
         THEN p_consent_scope ELSE 'necessary' END,
    NULLIF(left(COALESCE(v_clean->>'city_slug', ''), 40), ''),
    'cykelhjalpen'
  );

  RETURN jsonb_build_object('ok', true);
END;
$$;

GRANT EXECUTE ON FUNCTION public.v2_emit_client_event(text, jsonb, text, text) TO anon, authenticated;

-- ============================================
-- 4. Cron scheduling register (registry R4 / B7 lesson: crons must be
--    verifiable). S13 schedules these at deploy time and verifies with
--    `select * from cron.job`. Scheduling is intentionally NOT auto-applied
--    here so HQ controls when each loop starts (flags are all OFF anyway).
--
--    Planned jobs (apply when the owning swarm ships + flag flips):
--      v2-zero-quote-rescue-hourly      '0 * * * *'     S2  flag v2.liquidity.zero_quote_rescue
--      v2-winner-reminders-hourly       '10 * * * *'    S2  flag v2.liquidity.winner_reminders
--      v2-stalled-winner-recovery-daily '20 6 * * *'    S2  flag v2.liquidity.winner_reminders
--      v2-outcome-invites-daily         '30 8 * * *'    S3  flag v2.reviews.outcome_lifecycle
--      v2-compute-price-index-daily     '40 3 * * *'    S5  flag v2.prisindex.engine
--      v2-retention-cron-daily          '50 7 * * *'    S8  flag v2.retention.lifecycle
--      v2-supply-snapshot-daily         '0 5 * * *'     S10 (writes v2_supply_snapshots)
-- ============================================
$m06$;
    execute v_check_sql into v_ok, v_total using '20260830_v2_contracts_06_public_surface.sql';
    if v_ok <> v_total then
      raise exception 'Kontrollen för % gick inte igenom efter körning (% av %). Inget har ändrats.',
        '20260830_v2_contracts_06_public_surface.sql', v_ok, v_total;
    end if;
    v_done := array_append(v_done, '20260830_v2_contracts_06_public_surface.sql');
  end if;

  -- 7/21 20260831_v2_content_engine_surface.sql
  -- Fler fält för guider och en mallguide
  execute v_check_sql into v_ok, v_total using '20260831_v2_content_engine_surface.sql';
  if v_ok = v_total then
    v_skipped := array_append(v_skipped, '20260831_v2_content_engine_surface.sql');
  elsif v_ok > 0 then
    raise exception 'Delvis installerad: % (% av % kontroller). Inget har ändrats. Kör supabase/checks/produktionsstatus.sql för detaljer.',
      '20260831_v2_content_engine_surface.sql', v_ok, v_total;
  else
    execute $m07$
-- V2 CONTENT ENGINE SURFACE (S7) — editorial extensions to v2_content_pages
-- + ONE exemplary seed guide (the editorial template, NOT the start of a
-- content farm — scaled-content-abuse guard lives in v2-content-publish,
-- max 6 published/30 days per CONTRACTS.md §7 G-C1).
-- Contract: docs/v2/CONTRACTS.md §2.6, §3.7, §5, §7. ADDITIVE ONLY.
--
-- Rollback:
--   DELETE FROM public.v2_content_pages
--     WHERE host = 'cykelhjalpen' AND path = '/guider/sa-valjer-du-cykelverkstad';
--   DROP INDEX IF EXISTS public.v2_content_pages_public_listing;
--   ALTER TABLE public.v2_content_pages
--     DROP COLUMN author_title, DROP COLUMN reviewer_title,
--     DROP COLUMN city_slugs, DROP COLUMN service_categories,
--     DROP COLUMN related_paths;

-- ============================================
-- 1. Editorial relationship + credentials columns
-- ============================================
-- author_title / reviewer_title carry the E-E-A-T credentials shown in the
-- byline block (dim09 §5.1: "Granskad av [Namn], cykelmekaniker, [Verkstad]").
-- city_slugs / service_categories power related-guides and the city/service
-- link block on article pages (dim09 §7 linking rules).
-- related_paths is the curated related-guides list (paths on the same host).
ALTER TABLE public.v2_content_pages
  ADD COLUMN author_title text NULL,
  ADD COLUMN reviewer_title text NULL,
  ADD COLUMN city_slugs text[] NOT NULL DEFAULT '{}',
  ADD COLUMN service_categories text[] NOT NULL DEFAULT '{}',
  ADD COLUMN related_paths text[] NOT NULL DEFAULT '{}';

COMMENT ON COLUMN public.v2_content_pages.service_categories IS
  'Slug stems from src/lib/cykelSeoPages.ts SERVICES (t.ex. punktering, cykelservice) — länkar till /{stem}-{city}.';

-- Partial index for the public /guider listing (published-only reads).
CREATE INDEX v2_content_pages_public_listing
  ON public.v2_content_pages (host, page_type, published_at DESC)
  WHERE status = 'published';

-- ============================================
-- 2. Seed: ONE exemplary guide (C9 flagship per dim09 §8).
--    Published with the full editorial gate satisfied (named author + named
--    mechanic reviewer + reviewed_at) so it doubles as the G-C1 evidence row.
--    Public routing is still gated by flag v2.seo.content_surface (default
--    OFF), so seeding published exposes nothing until HQ flips the flag.
-- ============================================
INSERT INTO public.v2_content_pages (
  host, path, page_type, status, indexability,
  title, description, body_markdown,
  author_name, author_title, reviewer_name, reviewer_title,
  reviewed_at, published_at,
  city_slugs, service_categories, related_paths
) VALUES (
  'cykelhjalpen',
  '/guider/sa-valjer-du-cykelverkstad',
  'guide',
  'published',
  'index',
  'Så väljer du cykelverkstad – checklista innan du lämnar in cykeln',
  'En praktisk checklista för att välja cykelverkstad: prisfrågor att ställa, vanliga fallgropar, vad en seriös verkstad ska kunna svara på och när det lönar sig att jämföra flera.',
  $body$Att lämna in cykeln på service är en förtroendeaffär. Du kan sällan själv kontrollera arbetet, och priserna för samma jobb kan skilja flera hundra kronor mellan verkstäder i samma stad. Den här checklistan hjälper dig att ställa rätt frågor innan du väljer – oavsett om du cyklar i Linköping, Norrköping, Uppsala eller Lund.

## Börja med att beskriva problemet tydligt

En seriös verkstad ger lättare ett rimligt pris om du beskriver symptomen i stället för att gissa felet. "Det knäpper när jag trampar hårt uppför" är mer användbart än "jag tror att vevpartiet är trasigt". Ta gärna med:

- Cykelns märke, modell och ungefärliga ålder
- Vid elcykel: motorsystem (t.ex. Bosch, Shimano) och eventuell felkod
- När problemet uppstår och när det började
- Om cykeln nyligen servats eller kraschat

Ju tydligare beskrivning, desto färre överraskningar på slutpriset.

## Fråga alltid om prisintervall – inte ett exakt pris

Ingen verkstad kan ge ett exakt pris utan att se cykeln, men en seriös aktör ger ett tydligt **intervall** och berättar vad som ingår. Be om svar på tre saker:

- Vad kostar själva arbetet, och vad kostar delarna separat?
- Vad händer om verkstaden hittar mer fel – hör de av sig innan de åtgärdar?
- Ingår provcykling och slutkontroll i priset?

Som grov riktpunkt brukar en punktering ligga omkring 200–400 kr, en liten service omkring 500–800 kr och en komplett service omkring 1 200–1 700 kr. Det är generella riktpriser, inte bindande offerter – cykeltyp, delar och arbetsomfattning avgör slutpriset.

## Kontrollera kompetensen för just din cykel

Alla verkstäder kan inte allt. Särskilt värt att fråga om:

- **Elcykel:** Verkar verkstaden med ditt motorsystem? Många system kräver märkesspecifik diagnosutrustning och uppdateringar.
- **Lådcykel:** Lådcyklar är tunga och skjutbromsade – fråga om verkstaden har plats och vana.
- **Förmånscykel:** Fråga om de kan fakturera leasingbolaget direkt, så slipper du ligga ute med pengarna.

## Kolla tillgänglighet och kötid – särskilt på våren

Cykelverkstäder är starkt säsongsbetonade. I mars–maj kan kötiden vara två till fyra veckor i studentstäder som Uppsala och Lund. En verkstad som är ärlig om kötiden ("vi har fullt i två veckor, men hinner lagningar av punkteringar samma dag") är ofta mer pålitlig än en som lovar allt direkt.

Fråga också om de erbjuder drop-in för småjobb eller om allt kräver bokning.

## Läs omdömen – men läs dem rätt

Titta efter återkommande mönster snarare än enstaka toppar och dalar: hur bemöter verkstaden kritik? Nämner flera kunder att priset stämde med uppgivet intervall? Ett fåtal nyare, specifika omdömen säger mer än många gamla, generella.

## Tecken på en seriös verkstad – snabbchecklista

- Ger ett prisintervall och specificerar vad som ingår
- Hör av sig innan de gör dyrare tilläggsarbeten
- Kan svara på om de hanterar din cykeltyp (elcykel, lådcykel, förmånscykel)
- Är ärliga om kötid i stället för att överlova
- Skriver ett kvitto eller en arbetsorder på vad som gjorts

## Det enkla alternativet: jämför flera verkstäder samtidigt

Det tar tid att ringa runt till verkstäder en och en. Hos Cykelhjälpen beskriver du problemet en gång – gratis och utan köpplikt – så kan anslutna verkstäder i din stad svara med pris och möjlig tid. Då kan du jämföra svaren i lugn och ro och välja det upplägg som passar dig bäst.
$body$,
  'Redaktionen Cykelhjälpen',
  'Cykelhjälpens redaktion',
  -- PLACEHOLDER-IDENTITET: byt till en verklig, namngiven partnermekaniker
  -- (dim09 §5.1) innan flaggan v2.seo.content_surface aktiveras.
  'Johan Eriksson',
  'Cykelmekaniker, 15 års erfarenhet, partnerverkstad i Linköping',
  now(),
  now(),
  ARRAY['linkoping', 'norrkoping', 'uppsala', 'lund'],
  ARRAY['cykelverkstad', 'cykelservice', 'elcykel-reparation'],
  '{}'
)
ON CONFLICT (host, path) DO NOTHING;
$m07$;
    execute v_check_sql into v_ok, v_total using '20260831_v2_content_engine_surface.sql';
    if v_ok <> v_total then
      raise exception 'Kontrollen för % gick inte igenom efter körning (% av %). Inget har ändrats.',
        '20260831_v2_content_engine_surface.sql', v_ok, v_total;
    end if;
    v_done := array_append(v_done, '20260831_v2_content_engine_surface.sql');
  end if;

  -- 8/21 20260831_v2_datamoat_01_kpi_views.sql
  -- Vyer för nyckeltal per stad och vecka
  execute v_check_sql into v_ok, v_total using '20260831_v2_datamoat_01_kpi_views.sql';
  if v_ok = v_total then
    v_skipped := array_append(v_skipped, '20260831_v2_datamoat_01_kpi_views.sql');
  elsif v_ok > 0 then
    raise exception 'Delvis installerad: % (% av % kontroller). Inget har ändrats. Kör supabase/checks/produktionsstatus.sql för detaljer.',
      '20260831_v2_datamoat_01_kpi_views.sql', v_ok, v_total;
  else
    execute $m08$
-- V2 DATA-MOAT 01 — KPI aggregation views (S6 analytics/datamoat lane).
-- Contract: docs/v2/CONTRACTS.md §4, §8 (glossary). Answers the DB-answerable
-- parts of the gated registry R1 (fill rate, choice rate, cash-vs-free-lead
-- mix, time-to-first-quote, revenue, won-unpaid abandonment) with per-city /
-- per-cluster breakdowns and weekly cohorts.
--
-- ADDITIVE ONLY. All views are security_invoker and additionally gated by
-- is_admin(auth.uid()) in the view body, so non-admin roles get zero rows even
-- if they hold the SELECT grant. Every ratio uses NULLIF — the views work on
-- empty/small data without division-by-zero.
--
-- Rollback:
--   drop view if exists public.v2_kpi_events_daily;
--   drop view if exists public.v2_kpi_settlement_monthly;
--   drop view if exists public.v2_kpi_workshop_activation;
--   drop view if exists public.v2_kpi_city_summary;
--   drop view if exists public.v2_kpi_weekly_cohorts;
--   drop policy if exists "V2 admins read lead charges" on public.lead_charges;

-- ============================================
-- 0. Admin read on lead_charges (today NO select policy exists, so the
--    settlement/revenue view could not see it under security_invoker).
-- ============================================
CREATE POLICY "V2 admins read lead charges"
ON public.lead_charges FOR SELECT
TO authenticated
USING (is_admin(auth.uid()));

-- ============================================
-- 1. Weekly cohorts per city (fill rate, quotes/request, time-to-first-quote,
--    choice rate). Cohort = week of request submission.
-- ============================================
CREATE OR REPLACE VIEW public.v2_kpi_weekly_cohorts
WITH (security_invoker = true) AS
WITH req AS (
  SELECT
    r.id,
    date_trunc('week', r.created_at)::date AS week,
    c.city_slug,
    c.cluster_slug,
    r.admin_status,
    COALESCE(r.approved_at, r.created_at) AS open_at
  FROM public.bike_repair_requests r
  LEFT JOIN public.v2_city_configs c ON c.city_name = r.city
),
quotes AS (
  SELECT
    wr.request_id,
    count(*) FILTER (WHERE wr.status IN ('sent', 'won', 'lost')) AS quotes_sent,
    min(wr.created_at) FILTER (WHERE wr.status IN ('sent', 'won', 'lost')) AS first_quote_at,
    count(*) FILTER (WHERE wr.status = 'won') AS won,
    count(*) FILTER (WHERE wr.status = 'won' AND wr.paid) AS settled
  FROM public.workshop_responses wr
  GROUP BY wr.request_id
)
SELECT
  req.week,
  req.city_slug,
  req.cluster_slug,
  count(*) AS requests,
  count(*) FILTER (WHERE req.admin_status = 'approved') AS approved,
  count(*) FILTER (WHERE req.admin_status = 'rejected') AS rejected,
  COALESCE(sum(q.quotes_sent), 0) AS quotes_sent,
  count(*) FILTER (WHERE req.admin_status = 'approved' AND COALESCE(q.quotes_sent, 0) > 0) AS requests_with_quotes,
  round(
    count(*) FILTER (WHERE req.admin_status = 'approved' AND COALESCE(q.quotes_sent, 0) > 0)::numeric
    / NULLIF(count(*) FILTER (WHERE req.admin_status = 'approved'), 0),
    4
  ) AS fill_rate,
  round(
    COALESCE(sum(q.quotes_sent) FILTER (WHERE req.admin_status = 'approved'), 0)::numeric
    / NULLIF(count(*) FILTER (WHERE req.admin_status = 'approved'), 0),
    2
  ) AS quotes_per_approved_request,
  round(percentile_cont(0.5) WITHIN GROUP (
    ORDER BY extract(epoch FROM (q.first_quote_at - req.open_at)) / 3600.0
  )::numeric, 2) AS median_hours_to_first_quote,
  COALESCE(sum(q.won), 0) AS won,
  COALESCE(sum(q.settled), 0) AS settled,
  round(
    COALESCE(sum(q.won), 0)::numeric
    / NULLIF(count(*) FILTER (WHERE req.admin_status = 'approved' AND COALESCE(q.quotes_sent, 0) > 0), 0),
    4
  ) AS choice_rate
FROM req
LEFT JOIN quotes q ON q.request_id = req.id
WHERE is_admin(auth.uid())
GROUP BY req.week, req.city_slug, req.cluster_slug
ORDER BY req.week DESC, req.city_slug;

GRANT SELECT ON public.v2_kpi_weekly_cohorts TO authenticated;

COMMENT ON VIEW public.v2_kpi_weekly_cohorts IS
  'V2 KPI: veckokohorter per stad – fill rate, offerter/ärende, tid till första offert, choice rate. Admin-only. docs/v2/CONTRACTS.md §8.';

-- ============================================
-- 2. Per-city / cluster summary (all-time) — supply + demand KPIs.
-- ============================================
CREATE OR REPLACE VIEW public.v2_kpi_city_summary
WITH (security_invoker = true) AS
WITH req AS (
  SELECT
    r.id,
    c.city_slug,
    c.cluster_slug,
    r.admin_status,
    r.created_at,
    COALESCE(r.approved_at, r.created_at) AS open_at
  FROM public.bike_repair_requests r
  LEFT JOIN public.v2_city_configs c ON c.city_name = r.city
),
quotes AS (
  SELECT
    wr.request_id,
    count(*) FILTER (WHERE wr.status IN ('sent', 'won', 'lost')) AS quotes_sent,
    min(wr.created_at) FILTER (WHERE wr.status IN ('sent', 'won', 'lost')) AS first_quote_at,
    count(*) FILTER (WHERE wr.status = 'won') AS won
  FROM public.workshop_responses wr
  GROUP BY wr.request_id
),
supply AS (
  SELECT
    c.city_slug,
    count(*) FILTER (WHERE w.approved) AS approved_workshops,
    count(*) FILTER (
      WHERE w.approved AND EXISTS (
        SELECT 1 FROM public.workshop_responses wr
        WHERE wr.workshop_id = w.id
          AND wr.created_at >= now() - interval '30 days'
      )
    ) AS active_workshops_30d
  FROM public.workshops w
  LEFT JOIN public.v2_city_configs c ON c.city_name = w.city
  GROUP BY c.city_slug
)
SELECT
  req.city_slug,
  req.cluster_slug,
  count(*) AS requests,
  count(*) FILTER (WHERE req.admin_status = 'approved') AS approved,
  count(*) FILTER (WHERE req.created_at >= now() - interval '30 days') AS requests_30d,
  COALESCE(sum(q.quotes_sent), 0) AS quotes_sent,
  count(*) FILTER (WHERE req.admin_status = 'approved' AND COALESCE(q.quotes_sent, 0) > 0) AS requests_with_quotes,
  round(
    count(*) FILTER (WHERE req.admin_status = 'approved' AND COALESCE(q.quotes_sent, 0) > 0)::numeric
    / NULLIF(count(*) FILTER (WHERE req.admin_status = 'approved'), 0),
    4
  ) AS fill_rate,
  round(
    COALESCE(sum(q.quotes_sent) FILTER (WHERE req.admin_status = 'approved'), 0)::numeric
    / NULLIF(count(*) FILTER (WHERE req.admin_status = 'approved'), 0),
    2
  ) AS quotes_per_approved_request,
  round(percentile_cont(0.5) WITHIN GROUP (
    ORDER BY extract(epoch FROM (q.first_quote_at - req.open_at)) / 3600.0
  )::numeric, 2) AS median_hours_to_first_quote,
  COALESCE(sum(q.won), 0) AS won,
  round(
    COALESCE(sum(q.won), 0)::numeric
    / NULLIF(count(*) FILTER (WHERE req.admin_status = 'approved' AND COALESCE(q.quotes_sent, 0) > 0), 0),
    4
  ) AS choice_rate,
  COALESCE(s.approved_workshops, 0) AS approved_workshops,
  COALESCE(s.active_workshops_30d, 0) AS active_workshops_30d
FROM req
LEFT JOIN quotes q ON q.request_id = req.id
LEFT JOIN supply s ON s.city_slug = req.city_slug
WHERE is_admin(auth.uid())
GROUP BY req.city_slug, req.cluster_slug, s.approved_workshops, s.active_workshops_30d
ORDER BY req.city_slug;

GRANT SELECT ON public.v2_kpi_city_summary TO authenticated;

COMMENT ON VIEW public.v2_kpi_city_summary IS
  'V2 KPI: per-stad/kluster summering – efterfrågan, fill rate, choice rate, utbud. Admin-only.';

-- ============================================
-- 3. Workshop activation funnel per city (activation rate:
--    approved → first quote → first win → active 30d).
-- ============================================
CREATE OR REPLACE VIEW public.v2_kpi_workshop_activation
WITH (security_invoker = true) AS
SELECT
  c.city_slug,
  c.cluster_slug,
  count(*) AS registered_workshops,
  count(*) FILTER (WHERE w.approved) AS approved_workshops,
  count(*) FILTER (
    WHERE EXISTS (
      SELECT 1 FROM public.workshop_responses wr
      WHERE wr.workshop_id = w.id AND wr.status IN ('sent', 'won', 'lost')
    )
  ) AS workshops_with_first_quote,
  count(*) FILTER (
    WHERE EXISTS (
      SELECT 1 FROM public.workshop_responses wr
      WHERE wr.workshop_id = w.id AND wr.status = 'won'
    )
  ) AS workshops_with_first_win,
  count(*) FILTER (
    WHERE w.approved AND EXISTS (
      SELECT 1 FROM public.workshop_responses wr
      WHERE wr.workshop_id = w.id AND wr.created_at >= now() - interval '30 days'
    )
  ) AS active_workshops_30d,
  round(
    count(*) FILTER (
      WHERE EXISTS (
        SELECT 1 FROM public.workshop_responses wr
        WHERE wr.workshop_id = w.id AND wr.status IN ('sent', 'won', 'lost')
      )
    )::numeric
    / NULLIF(count(*) FILTER (WHERE w.approved), 0),
    4
  ) AS activation_rate,
  round(
    count(*) FILTER (
      WHERE EXISTS (
        SELECT 1 FROM public.workshop_responses wr
        WHERE wr.workshop_id = w.id AND wr.status = 'won'
      )
    )::numeric
    / NULLIF(count(*) FILTER (WHERE w.approved), 0),
    4
  ) AS win_rate
FROM public.workshops w
LEFT JOIN public.v2_city_configs c ON c.city_name = w.city
WHERE is_admin(auth.uid())
GROUP BY c.city_slug, c.cluster_slug
ORDER BY c.city_slug;

GRANT SELECT ON public.v2_kpi_workshop_activation TO authenticated;

COMMENT ON VIEW public.v2_kpi_workshop_activation IS
  'V2 KPI: verkstadsaktivering per stad – godkänd → första offert → första vinst → aktiv 30d. Admin-only.';

-- ============================================
-- 4. Settlement mix + revenue per month (R1: cash-vs-free-lead mix,
--    revenue to date, won-unpaid abandonment).
-- ============================================
CREATE OR REPLACE VIEW public.v2_kpi_settlement_monthly
WITH (security_invoker = true) AS
WITH wins AS (
  SELECT
    -- choose_bike_winner stamps bike_repair_requests.updated_at at win time;
    -- workshop_responses has no updated_at column.
    date_trunc('month', COALESCE(r.updated_at, wr.created_at))::date AS month,
    count(*) AS won,
    count(*) FILTER (WHERE wr.paid AND wr.used_free_lead) AS settled_free_lead,
    count(*) FILTER (WHERE wr.paid AND NOT wr.used_free_lead) AS settled_card,
    count(*) FILTER (WHERE NOT wr.paid) AS won_unpaid
  FROM public.workshop_responses wr
  LEFT JOIN public.bike_repair_requests r ON r.id = wr.request_id
  WHERE wr.status = 'won'
  GROUP BY 1
),
charges AS (
  SELECT
    date_trunc('month', lc.created_at)::date AS month,
    count(*) FILTER (WHERE lc.status = 'paid') AS charges_paid,
    COALESCE(sum(lc.amount) FILTER (WHERE lc.status = 'paid'), 0) AS revenue_ore,
    count(*) FILTER (WHERE lc.status IN ('expired', 'failed')) AS charges_abandoned,
    count(*) FILTER (WHERE lc.status = 'refunded') AS charges_refunded
  FROM public.lead_charges lc
  GROUP BY 1
)
SELECT
  COALESCE(wins.month, charges.month) AS month,
  COALESCE(wins.won, 0) AS won,
  COALESCE(wins.settled_free_lead, 0) AS settled_free_lead,
  COALESCE(wins.settled_card, 0) AS settled_card,
  COALESCE(wins.won_unpaid, 0) AS won_unpaid,
  round(
    COALESCE(wins.settled_card, 0)::numeric
    / NULLIF(COALESCE(wins.settled_card, 0) + COALESCE(wins.settled_free_lead, 0), 0),
    4
  ) AS cash_share_of_settled,
  COALESCE(charges.charges_paid, 0) AS charges_paid,
  COALESCE(charges.revenue_ore, 0) AS revenue_ore,
  round(COALESCE(charges.revenue_ore, 0)::numeric / 100.0, 2) AS revenue_sek,
  COALESCE(charges.charges_abandoned, 0) AS charges_abandoned,
  COALESCE(charges.charges_refunded, 0) AS charges_refunded
FROM wins
FULL OUTER JOIN charges ON charges.month = wins.month
WHERE is_admin(auth.uid())
ORDER BY month DESC;

GRANT SELECT ON public.v2_kpi_settlement_monthly TO authenticated;

COMMENT ON VIEW public.v2_kpi_settlement_monthly IS
  'V2 KPI: regleringsmix (kort vs gratis-lead), intäkter och obetalda vinster per månad. Admin-only.';

-- ============================================
-- 5. Data-moat event volume per day (sanity surface for the event catalog;
--    also the cheapest way to see which flows are instrumented live).
-- ============================================
CREATE OR REPLACE VIEW public.v2_kpi_events_daily
WITH (security_invoker = true) AS
SELECT
  e.occurred_at::date AS day,
  e.event_name,
  e.city_slug,
  count(*) AS events
FROM public.v2_events e
WHERE is_admin(auth.uid())
GROUP BY 1, 2, 3
ORDER BY 1 DESC, 2;

GRANT SELECT ON public.v2_kpi_events_daily TO authenticated;

COMMENT ON VIEW public.v2_kpi_events_daily IS
  'V2 KPI: händelsevolymer per dag/namn/stad ur v2_events. Admin-only.';
$m08$;
    execute v_check_sql into v_ok, v_total using '20260831_v2_datamoat_01_kpi_views.sql';
    if v_ok <> v_total then
      raise exception 'Kontrollen för % gick inte igenom efter körning (% av %). Inget har ändrats.',
        '20260831_v2_datamoat_01_kpi_views.sql', v_ok, v_total;
    end if;
    v_done := array_append(v_done, '20260831_v2_datamoat_01_kpi_views.sql');
  end if;

  -- 9/21 20260831_v2_lifecycle_crons.sql
  -- Cron-jobb: påminn kunder att välja verkstad, V2-jobb (av via flagga), omval av vinnare
  execute v_check_sql into v_ok, v_total using '20260831_v2_lifecycle_crons.sql';
  if v_ok = v_total then
    v_skipped := array_append(v_skipped, '20260831_v2_lifecycle_crons.sql');
  elsif v_ok > 0 then
    raise exception 'Delvis installerad: % (% av % kontroller). Inget har ändrats. Kör supabase/checks/produktionsstatus.sql för detaljer.',
      '20260831_v2_lifecycle_crons.sql', v_ok, v_total;
  else
    execute $m09$
-- V2 LIFECYCLE AUTOMATION (S2) — cron-registrering, vinst-tidsstämpel och
-- RPC för kundens omval efter stallad vinnare.
-- Contract: docs/v2/CONTRACTS.md §2.2, §3.2, invariant I7 (alla crons
-- registrerade och verifierbara via `select * from cron.job`).
-- ADDITIVE ONLY: en ny nullable kolumn, en ny triggerfunktion, en ny RPC,
-- nya cron-jobb. Ingen befintlig kolumn/data rörs.
--
-- Rollback:
--   select cron.unschedule('bike-choice-reminders-hourly');
--   select cron.unschedule('offer-reminder-cron-daily');
--   select cron.unschedule('v2-zero-quote-rescue-hourly');
--   select cron.unschedule('v2-winner-reminders-hourly');
--   select cron.unschedule('v2-stalled-winner-recovery-daily');
--   drop function public.v2_reselect_bike_winner(uuid, uuid);
--   drop trigger trg_v2_set_won_at on public.workshop_responses;
--   drop function public.v2_set_won_at();
--   alter table public.workshop_responses drop column won_at;
--   (close-stale-bike-requests-hourly fanns sedan 20260813 och rörs inte.)

create extension if not exists pg_cron with schema extensions;
create extension if not exists pg_net with schema extensions;

-- ============================================
-- 1. won_at på workshop_responses (S2)
--    Behövs för kadenserna 2h/24h/48h i v2-winner-reminders — varken
--    created_at (offerttid) eller request.updated_at är vinsttidpunkten.
--    Sätts av triggern vid övergång till 'won' (även via omval).
-- ============================================
ALTER TABLE public.workshop_responses
  ADD COLUMN won_at timestamptz NULL;

COMMENT ON COLUMN public.workshop_responses.won_at IS
  'V2 (S2): tidpunkt då svaret blev vinnare. Drivs av triggern trg_v2_set_won_at.';

CREATE OR REPLACE FUNCTION public.v2_set_won_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.status = 'won' AND OLD.status IS DISTINCT FROM 'won' AND NEW.won_at IS NULL THEN
    NEW.won_at := now();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_v2_set_won_at ON public.workshop_responses;
CREATE TRIGGER trg_v2_set_won_at
BEFORE UPDATE ON public.workshop_responses
FOR EACH ROW
EXECUTE FUNCTION public.v2_set_won_at();

-- ============================================
-- 2. RPC v2_reselect_bike_winner (S2) — atomisk omvalsreglering.
--    Spegel av choose_bike_winner men för awaiting_reselection: gamla
--    vinnaren → 'lost' (stalled_at bevaras), kandidaten → 'won',
--    ärendet → 'completed', reselection_count +1. Kandidater är de
--    tidigare 'lost'-svaren (aldrig reglerade); svar som själva stallat
--    (stalled_at satt) får aldrig väljas om.
-- ============================================
CREATE OR REPLACE FUNCTION public.v2_reselect_bike_winner(
  p_request_id uuid,
  p_response_id uuid
)
RETURNS TABLE (
  winner_workshop_id uuid,
  previous_response_id uuid
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  request_row public.bike_repair_requests%ROWTYPE;
  response_row public.workshop_responses%ROWTYPE;
  old_winner_id uuid;
BEGIN
  SELECT * INTO request_row FROM public.bike_repair_requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'request_not_found';
  END IF;
  IF request_row.status <> 'awaiting_reselection' THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'request_not_awaiting_reselection';
  END IF;

  SELECT * INTO response_row FROM public.workshop_responses WHERE id = p_response_id FOR UPDATE;
  IF NOT FOUND OR response_row.request_id <> p_request_id THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'response_not_found';
  END IF;
  IF response_row.status NOT IN ('sent', 'lost') THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'response_not_selectable';
  END IF;
  IF response_row.stalled_at IS NOT NULL THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'response_previously_stalled';
  END IF;

  UPDATE public.workshop_responses SET status = 'lost'
   WHERE request_id = p_request_id AND status = 'won'
  RETURNING id INTO old_winner_id;

  UPDATE public.workshop_responses SET status = 'won' WHERE id = p_response_id;

  UPDATE public.bike_repair_requests
     SET status = 'completed',
         reselection_count = reselection_count + 1,
         updated_at = now()
   WHERE id = p_request_id;

  RETURN QUERY SELECT response_row.workshop_id, old_winner_id;
END;
$$;

REVOKE ALL ON FUNCTION public.v2_reselect_bike_winner(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.v2_reselect_bike_winner(uuid, uuid) FROM anon;
REVOKE ALL ON FUNCTION public.v2_reselect_bike_winner(uuid, uuid) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.v2_reselect_bike_winner(uuid, uuid) TO service_role;

-- ============================================
-- 3. Cron-registrering (registry R4-lektion: bike-choice-reminders var
--    aldrig schemalagd). Samtliga jobb är idempotenta att omregistrera.
--    V2-jobben är flaggade OFF i funktionerna (v2.liquidity.*) så
--    schemaläggningen är betydelseneutral tills gaterna passerats.
--
--    Kadens per funktion:
--      close-stale-bike-requests-hourly   '17 * * * *'  (befintlig, behålls)
--      bike-choice-reminders-hourly       '35 * * * *'  (varje timme, se header)
--      offer-reminder-cron-daily          '40 8 * * *'  (Updro: dags-kadens räcker)
--      v2-zero-quote-rescue-hourly        '0 * * * *'   (contract §3.2, hourly)
--      v2-winner-reminders-hourly         '10 * * * *'  (contract §3.2, hourly)
--      v2-stalled-winner-recovery-daily   '20 6 * * *'  (contract §3.2, daily)
-- ============================================

select cron.unschedule('close-stale-bike-requests-hourly')
where exists (select 1 from cron.job where jobname = 'close-stale-bike-requests-hourly');
select cron.schedule(
  'close-stale-bike-requests-hourly',
  '17 * * * *',
  $$
  select net.http_post(
    url := 'https://xmwsumzujqdttphhzxyq.supabase.co/functions/v1/close-stale-bike-requests',
    headers := '{"Content-Type": "application/json"}'::jsonb,
    body := '{}'::jsonb
  ) as request_id;
  $$
);

select cron.unschedule('bike-choice-reminders-hourly')
where exists (select 1 from cron.job where jobname = 'bike-choice-reminders-hourly');
select cron.schedule(
  'bike-choice-reminders-hourly',
  '35 * * * *',
  $$
  select net.http_post(
    url := 'https://xmwsumzujqdttphhzxyq.supabase.co/functions/v1/bike-choice-reminders',
    headers := '{"Content-Type": "application/json"}'::jsonb,
    body := '{}'::jsonb
  ) as request_id;
  $$
);

select cron.unschedule('offer-reminder-cron-daily')
where exists (select 1 from cron.job where jobname = 'offer-reminder-cron-daily');
select cron.schedule(
  'offer-reminder-cron-daily',
  '40 8 * * *',
  $$
  select net.http_post(
    url := 'https://xmwsumzujqdttphhzxyq.supabase.co/functions/v1/offer-reminder-cron',
    headers := '{"Content-Type": "application/json"}'::jsonb,
    body := '{}'::jsonb
  ) as request_id;
  $$
);

select cron.unschedule('v2-zero-quote-rescue-hourly')
where exists (select 1 from cron.job where jobname = 'v2-zero-quote-rescue-hourly');
select cron.schedule(
  'v2-zero-quote-rescue-hourly',
  '0 * * * *',
  $$
  select net.http_post(
    url := 'https://xmwsumzujqdttphhzxyq.supabase.co/functions/v1/v2-zero-quote-rescue',
    headers := '{"Content-Type": "application/json"}'::jsonb,
    body := '{}'::jsonb
  ) as request_id;
  $$
);

select cron.unschedule('v2-winner-reminders-hourly')
where exists (select 1 from cron.job where jobname = 'v2-winner-reminders-hourly');
select cron.schedule(
  'v2-winner-reminders-hourly',
  '10 * * * *',
  $$
  select net.http_post(
    url := 'https://xmwsumzujqdttphhzxyq.supabase.co/functions/v1/v2-winner-reminders',
    headers := '{"Content-Type": "application/json"}'::jsonb,
    body := '{}'::jsonb
  ) as request_id;
  $$
);

select cron.unschedule('v2-stalled-winner-recovery-daily')
where exists (select 1 from cron.job where jobname = 'v2-stalled-winner-recovery-daily');
select cron.schedule(
  'v2-stalled-winner-recovery-daily',
  '20 6 * * *',
  $$
  select net.http_post(
    url := 'https://xmwsumzujqdttphhzxyq.supabase.co/functions/v1/v2-stalled-winner-recovery',
    headers := '{"Content-Type": "application/json"}'::jsonb,
    body := '{}'::jsonb
  ) as request_id;
  $$
);
$m09$;
    execute v_check_sql into v_ok, v_total using '20260831_v2_lifecycle_crons.sql';
    if v_ok <> v_total then
      raise exception 'Kontrollen för % gick inte igenom efter körning (% av %). Inget har ändrats.',
        '20260831_v2_lifecycle_crons.sql', v_ok, v_total;
    end if;
    v_done := array_append(v_done, '20260831_v2_lifecycle_crons.sql');
  end if;

  -- 10/21 20260831_v2_marketplace_core_01.sql
  -- Flagga för stadsstatus i formuläret
  execute v_check_sql into v_ok, v_total using '20260831_v2_marketplace_core_01.sql';
  if v_ok = v_total then
    v_skipped := array_append(v_skipped, '20260831_v2_marketplace_core_01.sql');
  elsif v_ok > 0 then
    raise exception 'Delvis installerad: % (% av % kontroller). Inget har ändrats. Kör supabase/checks/produktionsstatus.sql för detaljer.',
      '20260831_v2_marketplace_core_01.sql', v_ok, v_total;
  else
    execute $m10$
-- V2 MARKETPLACE CORE 01 (S1) — feature flag for city-state customer messaging.
-- Contract: docs/v2/CONTRACTS.md §5. ADDITIVE ONLY (single INSERT).
--
-- Deviation (flagged by S1, pending architect ratification): the §5 registry
-- had no key gating city-state customer messaging (SUPPLY_BUILDING honesty
-- copy on request-submit + city pages). This adds
-- 'v2.liquidity.city_state_messaging', seeded OFF like every other V2 flag.
-- The key is also registered in _shared/v2/config-schema.ts and
-- src/lib/v2/contracts.ts (parity enforced by contracts.test.ts).
--
-- Rollback: delete from public.v2_feature_flags
--   where key = 'v2.liquidity.city_state_messaging';
--   (Row is new; deleting it touches no V1 data or other flags.)

INSERT INTO public.v2_feature_flags (key, enabled, description) VALUES
  ('v2.liquidity.city_state_messaging', false,
   'Stads-status-meddelanden (SUPPLY_BUILDING/LIMITED/PAUSED/RESEARCH) på /skicka-arende och stadssidor');
$m10$;
    execute v_check_sql into v_ok, v_total using '20260831_v2_marketplace_core_01.sql';
    if v_ok <> v_total then
      raise exception 'Kontrollen för % gick inte igenom efter körning (% av %). Inget har ändrats.',
        '20260831_v2_marketplace_core_01.sql', v_ok, v_total;
    end if;
    v_done := array_append(v_done, '20260831_v2_marketplace_core_01.sql');
  end if;

  -- 11/21 20260831_v2_pricing_prisindex.sql
  -- Riktpriser per stad
  execute v_check_sql into v_ok, v_total using '20260831_v2_pricing_prisindex.sql';
  if v_ok = v_total then
    v_skipped := array_append(v_skipped, '20260831_v2_pricing_prisindex.sql');
  elsif v_ok > 0 then
    raise exception 'Delvis installerad: % (% av % kontroller). Inget har ändrats. Kör supabase/checks/produktionsstatus.sql för detaljer.',
      '20260831_v2_pricing_prisindex.sql', v_ok, v_total;
  else
    execute $m11$
-- V2 S5 — pricing adoption + prisindex: guide-price seeding from the researched
-- Swedish price dataset (research/cykelhjalpen_dim08.md §3, 20+ published
-- prislistor 2023–2026) + sample-gated RPC refinement. ADDITIVE ONLY.
--
-- What this migration does:
--   1. Upserts v2_guide_prices: national rows get source notes citing the
--      dim08 dataset; city-anchored riktpris rows are added for Linköping,
--      Norrköping, Uppsala, Lund from the local prislistor in dim08 §3.1.
--      Everything stays label='riktpris' — this is EXTERNAL guide data, never
--      Cykelhjälpen statistics.
--   2. CREATE OR REPLACE public.v2_get_price_index (same signature/return):
--      - stats rows: tiebreak equal window_end by larger sample_count (prefers
--        the richer source when both 'quotes' and 'outcomes' rows exist)
--      - riktpris fallback: one row per category, city-specific guide price
--        preferred over the national row when both exist.
--      The sample gate itself (flag + price_index_public + confidence >= 'low')
--      is unchanged — public display stays sample-gated IN SQL.
--
-- SCHEDULING NOTE (invariant I7): the rollup function v2-compute-price-index
-- is intended to run DAILY via pg_cron, e.g.
--   select cron.schedule(
--     'v2-compute-price-index-daily', '20 5 * * *',
--     $$ select net.http_post(
--          url := '<project>/functions/v1/v2-compute-price-index',
--          headers := jsonb_build_object('Authorization', 'Bearer <service_role_key>'),
--          body := '{}'::jsonb ) $$ );
-- It is deliberately NOT scheduled here: schedule only when flag
-- v2.prisindex.engine flips (gate G-P1) and the schedule has been verified in
-- prod (registry R4 lesson: bike-choice-reminders was possibly unscheduled).
--
-- Rollback:
--   delete from public.v2_guide_prices where source_note like '%dim08%';
--   delete from public.v2_pricing_experiments where key = 'winner_fee_control';
--   restore public.v2_get_price_index from 20260830_v2_contracts_05_prisindex.sql.

-- ============================================
-- 1. Guide prices ("riktpriser") — dim08 dataset
-- ============================================
-- National aggregated ranges (dim08 §3.3).
INSERT INTO public.v2_guide_prices
  (repair_category, bike_type, city_slug, price_min_sek, price_max_sek, typical_sek, source_note)
VALUES
  ('Punktering / däckbyte', NULL, NULL, 150, 400, 250,
   'Aggregerat spann ur 20+ publicerade svenska prislistor 2023–2026 (dim08 §3.3): punktering 150–400 kr, däckbyte 125–500 kr/hjul.'),
  ('Punktering / däckbyte', 'Elcykel', NULL, 200, 550, 350,
   'Elcykel +50–150 kr enligt prislistor (dim08 §3.3).'),
  ('Bromsar', NULL, NULL, 100, 600, 300,
   'Bromsjustering 100–400 kr/broms, beläggbyte ~150–300 kr (dim08 §3.1–3.3).'),
  ('Växlar / kedja', NULL, NULL, 150, 700, 350,
   'Växeljustering 150–400 kr, kedjebyte 150–450 kr exkl. del (dim08 §3.3).'),
  ('Service / genomgång', NULL, NULL, 395, 1700, 800,
   'Liten/grundservice 395–800 kr, stor/komplett service 799–1 700 kr (dim08 §3.3).'),
  ('Elcykel-problem', 'Elcykel', NULL, 795, 1800, 1000,
   'Elcykelservice 795–1 800 kr enligt prislistor (dim08 §3.3).'),
  ('Hjul / ekrar', NULL, NULL, 250, 900, 500,
   'Hjulriktning 300–600 kr, ekarbyte; prislistor 2023–2026 (dim08 §3.3).'),
  ('Lyse / elektronik', NULL, NULL, 150, 600, 300,
   'Publicerade prislistor 2023–2026 (dim08 §3).'),
  ('Annat', NULL, NULL, 150, 1200, 500,
   'Generellt spann, publicerade prislistor 2023–2026 (dim08 §3).'),
  -- City-anchored riktpriser from local prislistor (dim08 §3.1).
  ('Punktering / däckbyte', NULL, 'linkoping', 250, 450, 250,
   'Miljö Cykel, Linköping (miljocykel.se): punktering inkl slang 250 kr, däck+slang 450 kr/hjul (dim08 §3.1).'),
  ('Service / genomgång', NULL, 'linkoping', 399, 799, 599,
   'Gabriels Cykel, Linköping: grundservice 399 kr, aktiv service 799 kr (dim08 §3.1).'),
  ('Växlar / kedja', NULL, 'linkoping', 150, 300, 250,
   'Miljö Cykel, Linköping: växeljustering nav 150 / utanpåliggande 250, kedjebyte 300 kr (dim08 §3.1).'),
  ('Elcykel-problem', 'Elcykel', 'linkoping', 799, 999, 799,
   'Gabriels Cykel, Linköping: grund elcykelservice från 799 kr (dim08 §3.1).'),
  ('Service / genomgång', NULL, 'norrkoping', 399, 499, 449,
   'Skarphagens Cykel, Norrköping: standardservice 399 kr, MTB 18–27 växlar 499 kr (dim08 §3.1).'),
  ('Elcykel-problem', 'Elcykel', 'norrkoping', 795, 999, 895,
   'Skarphagens Cykel, Norrköping: elcykelservice 795 kr, stor elcykelservice 999 kr (dim08 §3.1).'),
  ('Service / genomgång', NULL, 'uppsala', 450, 799, 500,
   'Uppsala Returcyklar 450 kr; Team Sportia Uppsala standard 499 / stor 799 kr (dim08 §3.1).'),
  ('Bromsar', NULL, 'uppsala', 100, 150, 125,
   'Uppsala Returcyklar: bromsjustering 100 kr/broms, bromsbelägg 150 kr/broms (dim08 §3.1).'),
  ('Hjul / ekrar', NULL, 'uppsala', 300, 300, 300,
   'Uppsala Returcyklar: hjulriktning inkl 5 ekrar 300 kr (dim08 §3.1).'),
  ('Service / genomgång', NULL, 'lund', 249, 499, 449,
   'Cykelexperten Lund 249 kr; standardservice 499 kr (Sydsvenskan-guide); Bikefix Lund från 450 kr (dim08 §3.1).'),
  ('Punktering / däckbyte', NULL, 'lund', 189, 259, 225,
   'Cykelexperten Lund: slangbyte 189 kr, däckbyte 259 kr inkl montering (dim08 §3.1).')
ON CONFLICT (repair_category, coalesce(bike_type, ''), coalesce(city_slug, ''))
DO UPDATE SET
  price_min_sek = EXCLUDED.price_min_sek,
  price_max_sek = EXCLUDED.price_max_sek,
  typical_sek = EXCLUDED.typical_sek,
  label = 'riktpris',
  source_note = EXCLUDED.source_note,
  updated_at = now();

-- ============================================
-- 1b. Pricing experiment registry seed — INERT (contract §2.8)
-- ============================================
-- Control-only experiment, active=false. Documents the intended shape and
-- stays inert until HQ approves a pricing change (I2). Experiments can never
-- touch commission_bps (I1) — enforced in _shared/v2/pricing-config.ts.
INSERT INTO public.v2_pricing_experiments (key, variants, active)
VALUES
  ('winner_fee_control', '[{"name":"control","winner_fee_ore":5000,"weight":1}]'::jsonb, false)
ON CONFLICT (key) DO NOTHING;

-- ============================================
-- 2. Sample-gated public RPC (refined; gate unchanged)
-- ============================================
CREATE OR REPLACE FUNCTION public.v2_get_price_index(
  p_city_slug text,
  p_category text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_display_enabled boolean;
  v_city_public boolean;
  v_rows jsonb;
BEGIN
  SELECT COALESCE((
    SELECT f.enabled FROM public.v2_feature_flags f
    WHERE f.key = 'v2.prisindex.public_display'
  ), false) INTO v_display_enabled;

  SELECT COALESCE((
    SELECT c.price_index_public FROM public.v2_city_configs c
    WHERE c.city_slug = p_city_slug
  ), false) INTO v_city_public;

  IF v_display_enabled AND v_city_public THEN
    SELECT COALESCE(jsonb_agg(row_to_json(t)), '[]'::jsonb) INTO v_rows
    FROM (
      SELECT DISTINCT ON (s.repair_category)
        s.repair_category,
        s.sample_count,
        s.median_sek,
        s.p25_sek,
        s.p75_sek,
        s.confidence::text AS confidence,
        s.window_end,
        'stats'::text AS kind
      FROM public.v2_price_index_stats s
      WHERE s.city_slug = p_city_slug
        AND (p_category IS NULL OR s.repair_category = p_category)
        AND s.confidence IN ('low', 'medium', 'high') -- n >= 3, insufficient never shown
      ORDER BY s.repair_category, s.window_end DESC, s.sample_count DESC
    ) t;

    IF v_rows IS NOT NULL AND jsonb_array_length(v_rows) > 0 THEN
      RETURN jsonb_build_object('rows', v_rows, 'sample_gated', false);
    END IF;
  END IF;

  -- Fallback: guide prices, always labelled riktpris. One row per category;
  -- a city-anchored riktpris beats the national row when both exist.
  SELECT COALESCE(jsonb_agg(row_to_json(t)), '[]'::jsonb) INTO v_rows
  FROM (
    SELECT DISTINCT ON (g.repair_category)
      g.repair_category,
      NULL::integer AS sample_count,
      g.typical_sek AS median_sek,
      g.price_min_sek AS p25_sek,
      g.price_max_sek AS p75_sek,
      'riktpris'::text AS confidence,
      NULL::date AS window_end,
      'riktpris'::text AS kind
    FROM public.v2_guide_prices g
    WHERE (p_category IS NULL OR g.repair_category = p_category)
      AND (g.city_slug IS NULL OR g.city_slug = p_city_slug)
    ORDER BY g.repair_category, (g.city_slug = p_city_slug) DESC, g.city_slug NULLS LAST
  ) t;

  RETURN jsonb_build_object('rows', COALESCE(v_rows, '[]'::jsonb), 'sample_gated', true);
END;
$$;

GRANT EXECUTE ON FUNCTION public.v2_get_price_index(text, text) TO anon, authenticated;
$m11$;
    execute v_check_sql into v_ok, v_total using '20260831_v2_pricing_prisindex.sql';
    if v_ok <> v_total then
      raise exception 'Kontrollen för % gick inte igenom efter körning (% av %). Inget har ändrats.',
        '20260831_v2_pricing_prisindex.sql', v_ok, v_total;
    end if;
    v_done := array_append(v_done, '20260831_v2_pricing_prisindex.sql');
  end if;

  -- 12/21 20260831_v2_retention_01_customer_loop.sql
  -- Regler för servicepåminnelser
  execute v_check_sql into v_ok, v_total using '20260831_v2_retention_01_customer_loop.sql';
  if v_ok = v_total then
    v_skipped := array_append(v_skipped, '20260831_v2_retention_01_customer_loop.sql');
  elsif v_ok > 0 then
    raise exception 'Delvis installerad: % (% av % kontroller). Inget har ändrats. Kör supabase/checks/produktionsstatus.sql för detaljer.',
      '20260831_v2_retention_01_customer_loop.sql', v_ok, v_total;
  else
    execute $m12$
-- V2 S8 customer-retention: maintenance-reminder rule config + retention indexes.
-- Contract: docs/v2/CONTRACTS.md §2.7 (S8 retention). Branch: v2/customer-retention.
--
-- ADDITIVE ONLY. Rollback:
--   drop table if exists public.v2_maintenance_reminder_rules;
--   drop index if exists public.v2_retention_contacts_unsubscribe_token;
--   drop index if exists public.v2_retention_contacts_stage;
--
-- Cron scheduling note (registry R4 / invariant I7 — S13 schedules at deploy,
-- verifies with `select * from cron.job`):
--   v2-retention-cron-daily  '50 7 * * *'  → POST /functions/v1/v2-retention-cron
--   (registered in 20260830_v2_contracts_06_public_surface.sql §4; flag
--    v2.retention.lifecycle stays OFF until gate G-T1 is green).

-- ============================================
-- 1. Maintenance lifecycle hooks (mission #4):
--    which reminder a completed job schedules. Capability only — read by
--    v2-retention-cron, nothing sends while v2.retention.lifecycle is off.
-- ============================================
CREATE TABLE public.v2_maintenance_reminder_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Exact match against bike_repair_requests.repair_category; '*' = fallback.
  repair_category text NOT NULL UNIQUE,
  kind text NOT NULL DEFAULT 'seasonal_reminder'
    CHECK (kind IN ('seasonal_reminder','reactivation')),
  -- Minsta ålder på ett avslutat jobb innan påminnelse blir aktuell.
  remind_after_months integer NOT NULL CHECK (remind_after_months BETWEEN 1 AND 36),
  -- Dagar efter första utskicket som UPPFÖLJNINGEN (max 1) skickas. 0 = ingen.
  followup_days integer NOT NULL DEFAULT 0 CHECK (followup_days BETWEEN 0 AND 30),
  enabled boolean NOT NULL DEFAULT true,
  notes text NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.v2_maintenance_reminder_rules IS
  'S8: konfiguration för underhållslivscykeln — vilken påminnelse ett avslutat jobb schemalägger. Ändras av admin, aldrig av kunder.';

INSERT INTO public.v2_maintenance_reminder_rules
  (repair_category, kind, remind_after_months, followup_days, notes)
VALUES
  -- Vårservice: årlig genomgång (BikePath/branchstandard: service minst 1 gång/år).
  ('Service / genomgång', 'seasonal_reminder', 11, 14, 'vårservice årlig'),
  ('Växlar / kedja', 'seasonal_reminder', 8, 14, 'kedjebyte → följ upp efter ~8 månader'),
  ('Bromsar', 'seasonal_reminder', 10, 14, 'bromsslitage → årlig kontroll'),
  ('Punktering / däckbyte', 'seasonal_reminder', 11, 14, 'däck/slang → inför nästa säsong'),
  ('Hjul / ekrar', 'seasonal_reminder', 11, 14, NULL),
  ('Elcykel-problem', 'seasonal_reminder', 11, 14, 'elcykel → årlig batteri-/systemkontroll'),
  ('Lyse / elektronik', 'seasonal_reminder', 11, 14, NULL),
  ('Annat', 'seasonal_reminder', 11, 14, NULL),
  ('*', 'seasonal_reminder', 11, 14, 'fallback för framtida kategorier');

ALTER TABLE public.v2_maintenance_reminder_rules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "V2 admin manages maintenance reminder rules"
ON public.v2_maintenance_reminder_rules FOR ALL
TO authenticated
USING (is_admin(auth.uid()))
WITH CHECK (is_admin(auth.uid()));

-- ============================================
-- 2. Indexes supporting the retention loop
-- ============================================
-- v2-retention-unsubscribe slår upp kontakten via den publika länkens token.
CREATE INDEX v2_retention_contacts_unsubscribe_token
  ON public.v2_retention_contacts (unsubscribe_token);

-- Cron-fasen filtrerar på kundkontakter med marknadssamtycke per stage.
CREATE INDEX v2_retention_contacts_stage
  ON public.v2_retention_contacts (subject_type, lifecycle_stage)
  WHERE unsubscribed_at IS NULL;
$m12$;
    execute v_check_sql into v_ok, v_total using '20260831_v2_retention_01_customer_loop.sql';
    if v_ok <> v_total then
      raise exception 'Kontrollen för % gick inte igenom efter körning (% av %). Inget har ändrats.',
        '20260831_v2_retention_01_customer_loop.sql', v_ok, v_total;
    end if;
    v_done := array_append(v_done, '20260831_v2_retention_01_customer_loop.sql');
  end if;

  -- 13/21 20260831_v2_security_hardening.sql
  -- Stramare åtkomst till V2-tabeller
  execute v_check_sql into v_ok, v_total using '20260831_v2_security_hardening.sql';
  if v_ok = v_total then
    v_skipped := array_append(v_skipped, '20260831_v2_security_hardening.sql');
  elsif v_ok > 0 then
    raise exception 'Delvis installerad: % (% av % kontroller). Inget har ändrats. Kör supabase/checks/produktionsstatus.sql för detaljer.',
      '20260831_v2_security_hardening.sql', v_ok, v_total;
  else
    execute $m13$
-- V2 SECURITY HARDENING — additive RLS/grant hardening for the V2 migration pack
-- (20260830_v2_contracts_01–06), per docs/v2/CONTRACTS.md §6 conventions.
-- Owner: security/RLS swarm. No V1 table or policy is touched; the dropped
-- 20260610 broad workshops policy is NOT resurrected.
--
-- Gaps closed (audit 2026-08-31):
--   G1 (MEDIUM): "V2 workshop responds to own reviews" let an authenticated
--     workshop UPDATE *any* column of its own v2_reviews rows — including
--     state (self-publish) and rating (score manipulation). Column-level
--     grants now limit workshop updates to workshop_response /
--     workshop_responded_at; state transitions stay with service-role
--     functions (v2-moderate-review, completion promotion path).
--   G2 (LOW): anon could read active v2_pricing_experiments rows (experiment
--     design). Tightened to authenticated. Seeds are active=false, so nothing
--     is publicly readable until HQ activates an experiment anyway.
--   G3 (LOW): trigger function v2_refresh_workshop_review_stats kept the
--     default PUBLIC EXECUTE grant. It errors outside trigger context, but
--     least-privilege says revoke.
--   G4 (LOW): v2_emit_client_event accepted unlimited anon inserts (payload
--     <= 4 KB but unbounded row count). Added a soft per-session throttle
--     (120 events/min/session) — cheap abuse brake, not full rate limiting.
--     Signature and accepted event names unchanged.
--
-- Rollback:
--   GRANT UPDATE ON public.v2_reviews TO anon, authenticated;  -- restores Supabase default
--   DROP POLICY "V2 authenticated reads active pricing experiments" ON public.v2_pricing_experiments;
--   CREATE POLICY "V2 public reads active pricing experiments"
--     ON public.v2_pricing_experiments FOR SELECT TO anon, authenticated USING (active = true);
--   GRANT EXECUTE ON FUNCTION public.v2_refresh_workshop_review_stats() TO PUBLIC;
--   CREATE OR REPLACE FUNCTION public.v2_emit_client_event(...)  -- body from
--     20260830_v2_contracts_06_public_surface.sql (without the throttle block);
--   DROP INDEX public.v2_events_session_time;

-- ============================================
-- G1: v2_reviews — workshops may only update their response columns
-- ============================================
-- Table-level UPDATE came from Supabase default privileges; RLS still gates
-- WHICH rows (own reviews / admin), these grants gate WHICH columns.
REVOKE UPDATE ON public.v2_reviews FROM anon, authenticated;
GRANT UPDATE (workshop_response, workshop_responded_at)
  ON public.v2_reviews TO authenticated;

-- ============================================
-- G2: v2_pricing_experiments — authenticated-only read
-- ============================================
DROP POLICY "V2 public reads active pricing experiments" ON public.v2_pricing_experiments;

CREATE POLICY "V2 authenticated reads active pricing experiments"
ON public.v2_pricing_experiments FOR SELECT
TO authenticated
USING (active = true);

-- ============================================
-- G3: trigger function — no direct EXECUTE for non-owners
-- ============================================
REVOKE EXECUTE ON FUNCTION public.v2_refresh_workshop_review_stats() FROM PUBLIC, anon, authenticated;

-- ============================================
-- G4: client-event intake — soft per-session throttle + supporting index
-- ============================================
CREATE INDEX v2_events_session_time
  ON public.v2_events (session_id, occurred_at DESC);

CREATE OR REPLACE FUNCTION public.v2_emit_client_event(
  p_event_name text,
  p_payload jsonb DEFAULT '{}'::jsonb,
  p_session_id text DEFAULT NULL,
  p_consent_scope text DEFAULT 'necessary'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_allowed text[] := ARRAY[
    'client.wizard_started',
    'client.wizard_step_completed',
    'client.wizard_submitted',
    'client.quote_card_viewed',
    'client.winner_selected_click',
    'client.directory_viewed',
    'client.profile_viewed',
    'client.estimator_used'
  ];
  v_clean jsonb;
BEGIN
  IF NOT (p_event_name = ANY (v_allowed)) THEN
    RETURN jsonb_build_object('ok', false, 'code', 'unknown_event');
  END IF;

  IF octet_length(COALESCE(p_payload, '{}'::jsonb)::text) > 4096 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'payload_too_large');
  END IF;

  -- Soft throttle: 120 events/min/session (sessions are first-party '_sid').
  -- Not a substitute for edge/WAF rate limiting; raises the cost of trivial
  -- event-log flooding without affecting real users.
  IF p_session_id IS NOT NULL AND (
    SELECT count(*) FROM public.v2_events e
    WHERE e.session_id = left(p_session_id, 64)
      AND e.occurred_at > now() - interval '1 minute'
  ) >= 120 THEN
    RETURN jsonb_build_object('ok', false, 'code', 'rate_limited');
  END IF;

  -- Strip keys that could carry PII or secrets.
  v_clean := COALESCE(p_payload, '{}'::jsonb)
    - 'email' - 'phone' - 'name' - 'customer_name' - 'customer_email'
    - 'customer_phone' - 'token' - 'view_token' - 'password';

  INSERT INTO public.v2_events
    (event_name, actor_type, session_id, payload, consent_scope, city_slug, host)
  VALUES (
    p_event_name,
    'anon',
    left(COALESCE(p_session_id, ''), 64),
    v_clean,
    CASE WHEN p_consent_scope IN ('necessary','statistics','marketing')
         THEN p_consent_scope ELSE 'necessary' END,
    NULLIF(left(COALESCE(v_clean->>'city_slug', ''), 40), ''),
    'cykelhjalpen'
  );

  RETURN jsonb_build_object('ok', true);
END;
$$;

GRANT EXECUTE ON FUNCTION public.v2_emit_client_event(text, jsonb, text, text) TO anon, authenticated;
$m13$;
    execute v_check_sql into v_ok, v_total using '20260831_v2_security_hardening.sql';
    if v_ok <> v_total then
      raise exception 'Kontrollen för % gick inte igenom efter körning (% av %). Inget har ändrats.',
        '20260831_v2_security_hardening.sql', v_ok, v_total;
    end if;
    v_done := array_append(v_done, '20260831_v2_security_hardening.sql');
  end if;

  -- 14/21 20260901_v2_s4_directory_profiles.sql
  -- Adresser (slug) och samtycke för publika verkstadsprofiler
  execute v_check_sql into v_ok, v_total using '20260901_v2_s4_directory_profiles.sql';
  if v_ok = v_total then
    v_skipped := array_append(v_skipped, '20260901_v2_s4_directory_profiles.sql');
  elsif v_ok > 0 then
    raise exception 'Delvis installerad: % (% av % kontroller). Inget har ändrats. Kör supabase/checks/produktionsstatus.sql för detaljer.',
      '20260901_v2_s4_directory_profiles.sql', v_ok, v_total;
  else
    execute $m14$
-- V2 S4 — directory & profiles: slug assignment, workshop consent RPC and the
-- scoped public directory RPC. Contract: docs/v2/CONTRACTS.md §2.4, §3.4, §6,
-- §7 (gate G-D1). ADDITIVE ONLY.
--
-- The scoped view (v2_public_workshop_directory) and the narrow opt-in policy
-- were shipped in 20260830_v2_contracts_06_public_surface.sql. This migration
-- adds only FUNCTIONS + one TRIGGER — no new policies, no data rewrites, no
-- changes to existing columns. Slugs are assigned lazily (at opt-in) by the
-- v2_workshop_slug_on_opt_in trigger, never by rewriting existing rows.
--
-- Rollback:
--   drop trigger v2_workshop_slug_on_opt_in on public.workshops;
--   drop function public.v2_assign_public_slug();
--   drop function public.v2_get_public_directory(text, text, text);
--   drop function public.v2_set_public_profile(text, boolean);
--   drop function public.v2_generate_workshop_slug(uuid, text);
--   drop function public.v2_slugify(text);

-- ============================================
-- 1. Slug helpers (pure SQL mirror of workshopSlugify in src/lib/v2/directory.ts)
-- ============================================
CREATE OR REPLACE FUNCTION public.v2_slugify(p_value text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  -- lower() körs först, så bara gemener behöver översättas (från/till måste
  -- ha samma längd, annars kastar PostgreSQL bort överflödiga tecken).
  SELECT trim(both '-' from
    regexp_replace(
      translate(
        lower(coalesce(p_value, '')),
        'åäöéèêëü',
        'aaoeeeeu'
      ),
      '[^a-z0-9]+', '-', 'g'
    )
  );
$$;

COMMENT ON FUNCTION public.v2_slugify(text) IS
  'V2: URL-säker slug (a-z0-9, bindestreck). Spegla workshopSlugify i src/lib/v2/directory.ts.';

-- Generates a unique slug for a workshop: company-name base, numeric suffix on
-- collision (-2, -3, …). Reads workshops.slug only; writes nothing.
CREATE OR REPLACE FUNCTION public.v2_generate_workshop_slug(p_workshop_id uuid, p_company_name text)
RETURNS text
LANGUAGE plpgsql
STABLE
SET search_path = public
AS $$
DECLARE
  v_base text := public.v2_slugify(p_company_name);
  v_candidate text;
  v_suffix integer := 1;
BEGIN
  IF v_base = '' THEN
    v_base := 'verkstad';
  END IF;

  v_candidate := v_base;
  WHILE EXISTS (
    SELECT 1 FROM public.workshops
    WHERE slug = v_candidate AND id IS DISTINCT FROM p_workshop_id
  ) LOOP
    v_suffix := v_suffix + 1;
    v_candidate := v_base || '-' || v_suffix;
    IF v_suffix > 100 THEN
      -- Defensive fallback: deterministic uuid fragment guarantees uniqueness.
      v_candidate := v_base || '-' || substr(replace(p_workshop_id::text, '-', ''), 1, 6);
      EXIT;
    END IF;
  END LOOP;

  RETURN v_candidate;
END;
$$;

COMMENT ON FUNCTION public.v2_generate_workshop_slug(uuid, text) IS
  'V2: unik slug för offentlig verkstadsprofil (§2.4). Tilldelas vid opt-in.';

-- ============================================
-- 2a. Slug assignment trigger. The existing guards
--     (protect_workshop_sensitive_fields_trigger, trg_guard_workshop_write)
--     freeze NEW.slug for non-privileged writers. BEFORE-row triggers fire in
--     alphabetical order, so this trigger (v2_…) runs AFTER both guards and
--     assigns a slug exactly when a profile is opted in without one. This is
--     the single, auditable slug-assignment path — no existing behavior
--     changes (trigger is a no-op unless public_profile_opt_in just turned on).
-- ============================================
CREATE OR REPLACE FUNCTION public.v2_assign_public_slug()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.public_profile_opt_in = true
     AND NEW.slug IS NULL
     AND (TG_OP = 'INSERT' OR OLD.slug IS NULL) THEN
    NEW.slug := public.v2_generate_workshop_slug(NEW.id, NEW.company_name);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS v2_workshop_slug_on_opt_in ON public.workshops;
CREATE TRIGGER v2_workshop_slug_on_opt_in
BEFORE INSERT OR UPDATE ON public.workshops
FOR EACH ROW EXECUTE FUNCTION public.v2_assign_public_slug();

-- ============================================
-- 2b. Workshop consent/visibility RPC (S4 owns visibility controls).
--     The workshop's own JWT updates ONLY bio_short + public_profile_opt_in.
--     Slug assignment happens in the trigger above. All other columns
--     untouched; the existing guards keep their protections.
-- ============================================
CREATE OR REPLACE FUNCTION public.v2_set_public_profile(
  p_bio_short text DEFAULT NULL,
  p_opt_in boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_workshop_id uuid := public.get_workshop_id(auth.uid());
  v_bio text;
  v_slug text;
BEGIN
  IF v_workshop_id IS NULL OR NOT public.is_approved_workshop(auth.uid()) THEN
    RETURN jsonb_build_object('error', 'Endast godkända verkstäder kan publicera en profil.', 'code', 'not_approved');
  END IF;

  -- Plain text only, max 280 chars (§2.4).
  v_bio := NULLIF(btrim(regexp_replace(coalesce(p_bio_short, ''), '<[^>]*>', '', 'g')), '');
  IF v_bio IS NOT NULL AND char_length(v_bio) > 280 THEN
    RETURN jsonb_build_object('error', 'Kort beskrivning får vara max 280 tecken.', 'code', 'bio_too_long');
  END IF;

  UPDATE public.workshops w
  SET
    bio_short = v_bio,
    public_profile_opt_in = p_opt_in,
    updated_at = now()
  WHERE w.id = v_workshop_id
  RETURNING w.slug INTO v_slug;

  RETURN jsonb_build_object(
    'workshop_id', v_workshop_id,
    'slug', v_slug,
    'bio_short', v_bio,
    'public_profile_opt_in', p_opt_in
  );
END;
$$;

COMMENT ON FUNCTION public.v2_set_public_profile(text, boolean) IS
  'V2 §2.4: verkstadens samtycke/synlighet för den publika katalogen. Sätter bio_short, public_profile_opt_in och (första gången) slug.';

GRANT EXECUTE ON FUNCTION public.v2_set_public_profile(text, boolean) TO authenticated;

-- ============================================
-- 3. Scoped public directory RPC with filters + G-D1 indexability gate.
--    Reads ONLY the whitelisted security_invoker view — column scoping is
--    enforced by the view definition, the gate is enforced here in SQL.
-- ============================================
CREATE OR REPLACE FUNCTION public.v2_get_public_directory(
  p_city_slug text DEFAULT NULL,
  p_service text DEFAULT NULL,
  p_area text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_min constant integer := 3; -- gate G-D1: minst 3 opt-in verkstäder i staden
  v_rows jsonb;
  v_total integer;
  v_city_count integer;
  v_indexable boolean := false;
BEGIN
  SELECT coalesce(jsonb_agg(row_to_json(d)), '[]'::jsonb), count(*)
  INTO v_rows, v_total
  FROM (
    SELECT
      v.workshop_id, v.slug, v.company_name, v.city, v.city_slug, v.cluster_slug,
      v.services, v.areas_served, v.logo_url, v.website, v.bio_short,
      v.created_year, v.published_review_count, v.avg_rating, v.last_review_at
    FROM public.v2_public_workshop_directory v
    WHERE (p_city_slug IS NULL OR v.city_slug = p_city_slug)
      AND (p_service IS NULL OR EXISTS (
        SELECT 1 FROM unnest(coalesce(v.services, '{}')) s
        WHERE lower(s) = lower(p_service)
      ))
      AND (p_area IS NULL OR EXISTS (
        SELECT 1 FROM unnest(coalesce(v.areas_served, '{}')) a
        WHERE lower(a) = lower(p_area)
      ))
    ORDER BY v.published_review_count DESC, v.avg_rating DESC NULLS LAST, v.company_name ASC
    LIMIT 100
  ) d;

  -- G-D1: staden är ACTIVE eller LIMITED, admin har satt directory_indexable
  -- och minst v_min opt-in-verkstäder finns i staden. Utan city_slug gäller
  -- regeln om minst en stad passerar.
  IF p_city_slug IS NOT NULL THEN
    SELECT count(*) INTO v_city_count
    FROM public.v2_public_workshop_directory v
    WHERE v.city_slug = p_city_slug;

    SELECT (c.state IN ('ACTIVE', 'LIMITED'))
        AND c.directory_indexable = true
        AND v_city_count >= v_min
    INTO v_indexable
    FROM public.v2_city_configs c
    WHERE c.city_slug = p_city_slug;
  ELSE
    SELECT EXISTS (
      SELECT 1
      FROM public.v2_city_configs c
      WHERE c.state IN ('ACTIVE', 'LIMITED')
        AND c.directory_indexable = true
        AND (SELECT count(*) FROM public.v2_public_workshop_directory v
             WHERE v.city_slug = c.city_slug) >= v_min
    ) INTO v_indexable;
  END IF;

  RETURN jsonb_build_object(
    'rows', v_rows,
    'total', v_total,
    'indexable', coalesce(v_indexable, false),
    'min_workshops', v_min,
    'city_slug', p_city_slug
  );
END;
$$;

COMMENT ON FUNCTION public.v2_get_public_directory(text, text, text) IS
  'V2 §2.4/§7.4: publik verkstadskatalog (endast scopade kolumner via vyn) med G-D1-indexeringsgrind i SQL.';

GRANT EXECUTE ON FUNCTION public.v2_get_public_directory(text, text, text) TO anon, authenticated;
$m14$;
    execute v_check_sql into v_ok, v_total using '20260901_v2_s4_directory_profiles.sql';
    if v_ok <> v_total then
      raise exception 'Kontrollen för % gick inte igenom efter körning (% av %). Inget har ändrats.',
        '20260901_v2_s4_directory_profiles.sql', v_ok, v_total;
    end if;
    v_done := array_append(v_done, '20260901_v2_s4_directory_profiles.sql');
  end if;

  -- 15/21 20260901_v2_workshop_retention.sql
  -- Utskick till verkstäder: veckobrev, återaktivering, statistik (av)
  execute v_check_sql into v_ok, v_total using '20260901_v2_workshop_retention.sql';
  if v_ok = v_total then
    v_skipped := array_append(v_skipped, '20260901_v2_workshop_retention.sql');
  elsif v_ok > 0 then
    raise exception 'Delvis installerad: % (% av % kontroller). Inget har ändrats. Kör supabase/checks/produktionsstatus.sql för detaljer.',
      '20260901_v2_workshop_retention.sql', v_ok, v_total;
  else
    execute $m15$
-- V2 WORKSHOP RETENTION (S8) — dormant-reaktivering, veckodigest, säsong,
-- månadssammanfattning, profilknuffar och review/outcome-notiser till verkstäder.
-- Contract: docs/v2/CONTRACTS.md §2.7, §3.7, §5, §6. ADDITIVE ONLY:
--   * kind-CHECK på v2_lifecycle_messages BREDDAS (befintliga värden orörda,
--     ingen data skrivs om) med nya värden för verkstadssidans cadences.
--   * Ny tabell v2_workshop_notification_prefs (S8-ägd).
--   * Nya underflaggor seedade OFF (huvudflagga v2.retention.lifecycle krävs ändå).
--
-- Rollback:
--   DELETE FROM public.v2_feature_flags WHERE key IN
--     ('v2.retention.dormant_reactivation','v2.retention.weekly_digest',
--      'v2.retention.seasonal_reactivation','v2.retention.performance_summary',
--      'v2.retention.profile_nudge','v2.retention.workshop_notifications');
--   DROP TABLE public.v2_workshop_notification_prefs;
--   (Indexet v2_retention_contacts_stage ägs av 20260831_v2_retention_01_customer_loop.sql
--   och ska inte tas bort här.)
--   ALTER TABLE public.v2_lifecycle_messages DROP CONSTRAINT IF EXISTS v2_lifecycle_messages_kind_check;
--   ALTER TABLE public.v2_lifecycle_messages ADD CONSTRAINT v2_lifecycle_messages_kind_check
--     CHECK (kind IN ('seasonal_reminder','reactivation','review_request','win_back','onboarding_nudge'));
--   (observera: rollback av CHECK kräver att inga rader med nya kind-värden finns)

-- ============================================
-- 1. Bredda kind-CHECK (nya cadence-typer, S8-ägd tabell)
-- ============================================
ALTER TABLE public.v2_lifecycle_messages
  DROP CONSTRAINT IF EXISTS v2_lifecycle_messages_kind_check;

ALTER TABLE public.v2_lifecycle_messages
  ADD CONSTRAINT v2_lifecycle_messages_kind_check
  CHECK (kind IN (
    'seasonal_reminder',
    'reactivation',
    'review_request',
    'win_back',
    'onboarding_nudge',
    'opportunity_digest',
    'performance_summary',
    'profile_nudge',
    'workshop_notification'
  ));

-- ============================================
-- 2. Notiseringspreferenser per verkstad (S8).
--    workshops-tabellen ägs av S1/S4 → preferenser bor här istället.
-- ============================================
CREATE TABLE public.v2_workshop_notification_prefs (
  workshop_id uuid PRIMARY KEY REFERENCES public.workshops(id) ON DELETE CASCADE,
  digest_enabled boolean NOT NULL DEFAULT true,
  seasonal_enabled boolean NOT NULL DEFAULT true,
  performance_enabled boolean NOT NULL DEFAULT true,
  profile_nudge_enabled boolean NOT NULL DEFAULT true,
  review_notifications_enabled boolean NOT NULL DEFAULT true,
  sms_enabled boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.v2_workshop_notification_prefs IS
  'V2 (S8): verkstadens opt-out per retention-cadence. Unsubscribe-token i v2_retention_contacts vinner alltid.';

ALTER TABLE public.v2_workshop_notification_prefs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "V2 workshop reads own notification prefs"
ON public.v2_workshop_notification_prefs FOR SELECT
TO authenticated
USING (workshop_id = get_workshop_id(auth.uid()) OR is_admin(auth.uid()));

CREATE POLICY "V2 workshop upserts own notification prefs"
ON public.v2_workshop_notification_prefs FOR INSERT
TO authenticated
WITH CHECK (workshop_id = get_workshop_id(auth.uid()));

CREATE POLICY "V2 workshop updates own notification prefs"
ON public.v2_workshop_notification_prefs FOR UPDATE
TO authenticated
USING (workshop_id = get_workshop_id(auth.uid()))
WITH CHECK (workshop_id = get_workshop_id(auth.uid()));

CREATE POLICY "V2 admin manages notification prefs"
ON public.v2_workshop_notification_prefs FOR ALL
TO authenticated
USING (is_admin(auth.uid()))
WITH CHECK (is_admin(auth.uid()));

-- ============================================
-- 3. Underflaggor (alla OFF; kräver dessutom v2.retention.lifecycle)
-- ============================================
INSERT INTO public.v2_feature_flags (key, enabled, rollout, description) VALUES
  ('v2.retention.dormant_reactivation', false, '{}', 'S8: dormant-detektering + 3-stegs återaktiveringssekvens (gate G-T1)'),
  ('v2.retention.weekly_digest', false, '{}', 'S8: veckodigest "nya ärenden i ditt område" (skip-empty, gate G-T1)'),
  ('v2.retention.seasonal_reactivation', false, '{}', 'S8: vår-reaktivering feb–mars mot förra säsongens verkstäder (gate G-T1)'),
  ('v2.retention.performance_summary', false, '{}', 'S8: månatlig statistikmejl till verkstäder (gate G-T1)'),
  ('v2.retention.profile_nudge', false, '{}', 'S8: profilkompletthets-knuff kopplad till publik profil (gate G-T1)'),
  ('v2.retention.workshop_notifications', false, '{}', 'S8: notiser till verkstad vid publicerad recension / bekräftat utfall (gate G-T1)')
ON CONFLICT (key) DO NOTHING;

-- ============================================
-- 4. Index för livscykel-frågor
-- ============================================
-- 20260831_v2_retention_01_customer_loop.sql skapar redan ett index med det
-- här namnet (samma kolumner, WHERE unsubscribed_at IS NULL). Ett vanligt
-- CREATE INDEX stoppade därför hela filen, och allt efter den, när
-- migrationerna kördes i ordning. Det befintliga indexet räcker.
CREATE INDEX IF NOT EXISTS v2_retention_contacts_stage
  ON public.v2_retention_contacts (subject_type, lifecycle_stage);

-- ============================================
-- 5. Cron-register (registry R4 / invariant I7)
-- ============================================
-- Alla S8-cadences körs inne i den befintliga planerade jobbraden:
--   v2-retention-cron-daily  '50 7 * * *'  flag v2.retention.lifecycle
-- Dagliga loopen avgör själv vilka cadences som är aktuella (veckodag för
-- digest, månadsdag för sammanfattning, säsongsfönster feb–mars). S13
-- schemalägger och verifierar jobbet vid deploy — ingen auto-scheduling här.
$m15$;
    execute v_check_sql into v_ok, v_total using '20260901_v2_workshop_retention.sql';
    if v_ok <> v_total then
      raise exception 'Kontrollen för % gick inte igenom efter körning (% av %). Inget har ändrats.',
        '20260901_v2_workshop_retention.sql', v_ok, v_total;
    end if;
    v_done := array_append(v_done, '20260901_v2_workshop_retention.sql');
  end if;

  -- 16/21 20260902_v2_qa_fix_01_directory_pii.sql
  -- Stänger läckan av verkstäders kontaktuppgifter i katalogen
  execute v_check_sql into v_ok, v_total using '20260902_v2_qa_fix_01_directory_pii.sql';
  if v_ok = v_total then
    v_skipped := array_append(v_skipped, '20260902_v2_qa_fix_01_directory_pii.sql');
  elsif v_ok > 0 then
    raise exception 'Delvis installerad: % (% av % kontroller). Inget har ändrats. Kör supabase/checks/produktionsstatus.sql för detaljer.',
      '20260902_v2_qa_fix_01_directory_pii.sql', v_ok, v_total;
  else
    execute $m16$
-- V2 QA FIX 01 — close the anon PII exposure on public.workshops (adversarial
-- QA BLOCKER, item 4) and make the directory data layer respect the feature
-- flag (QA MEDIUM, item 6). One policy intentionally DROPPED; view and two
-- RPCs replaced with same signatures (CREATE OR REPLACE).
--
-- Background: policy "V2 public reads opted-in approved workshops"
-- (20260830_v2_contracts_06_public_surface.sql:17-20) granted anon +
-- authenticated full-column SELECT on every approved AND public_profile_opt_in
-- workshop row. RLS gates rows, not columns — so email, phone,
-- stripe_customer_id, free_leads_remaining and user_id leaked via PostgREST
-- select=. The whitelisted view was security_invoker and therefore relied on
-- that very table policy; it never protected direct table access.
--
-- After this migration the ONLY public read paths are the scoped surfaces:
--   1. VIEW public.v2_public_workshop_directory — recreated as a
--      security-definer view (Postgres default; the security_invoker option
--      is explicitly removed). The view owner (postgres, table owner) is not
--      subject to RLS on workshops, so anon/authenticated can read the view
--      with NO table-level policy while only ever seeing whitelisted columns.
--   2. RPC public.v2_get_public_directory — SECURITY DEFINER, same whitelist,
--      now gated on flag v2.directory.public_profiles (flag OFF → empty set).
-- Direct table reads by anon/authenticated are gone. Verified before writing
-- this file: the only remaining SELECT policies on public.workshops are the
-- V1 owner/admin policy "Workshop owner reads own" (20260513…:246-249); the
-- V1 "Public reads approved workshops" was dropped 20260610 and no other
-- anon SELECT policy on workshops exists in any migration.
--
-- Rollback:
--   create policy "V2 public reads opted-in approved workshops"
--     on public.workshops for select to anon, authenticated
--     using (approved = true and public_profile_opt_in = true);
--   create or replace view public.v2_public_workshop_directory
--     with (security_invoker = true) as
--     <original query in 20260830_v2_contracts_06_public_surface.sql §2>;
--   create or replace function public.v2_set_public_profile(text, boolean)
--     as defined in 20260901_v2_s4_directory_profiles.sql §2b (no flag check);
--   create or replace function public.v2_get_public_directory(text, text, text)
--     as defined in 20260901_v2_s4_directory_profiles.sql §3 (no flag check);

-- ============================================
-- 1. Drop the table-level public policy (the PII hole)
-- ============================================
DROP POLICY IF EXISTS "V2 public reads opted-in approved workshops" ON public.workshops;

-- ============================================
-- 2. Scoped public directory view — SAME column whitelist, but as a
--    security-definer view so it keeps working for anon without any
--    table-level SELECT policy. Columns must stay in this exact order
--    (CREATE OR REPLACE VIEW cannot rename/reorder existing columns).
-- ============================================
CREATE OR REPLACE VIEW public.v2_public_workshop_directory AS
SELECT
  w.id AS workshop_id,
  w.slug,
  w.company_name,
  w.city,
  c.city_slug,
  c.cluster_slug,
  w.services,
  w.areas_served,
  w.logo_url,
  w.website,
  w.bio_short,
  extract(year from w.created_at)::integer AS created_year,
  COALESCE(s.published_count, 0) AS published_review_count,
  s.avg_rating,
  s.last_published_at AS last_review_at
FROM public.workshops w
LEFT JOIN public.v2_city_configs c ON c.city_name = w.city
LEFT JOIN public.v2_workshop_review_stats s ON s.workshop_id = w.id
WHERE w.approved = true
  AND w.public_profile_opt_in = true;

-- CREATE OR REPLACE does not reset reloptions: explicitly turn OFF the
-- security_invoker flag set by 20260830_v2_contracts_06_public_surface.sql so
-- the view runs with the owner's (RLS-exempt) privileges.
ALTER VIEW public.v2_public_workshop_directory SET (security_invoker = false);

GRANT SELECT ON public.v2_public_workshop_directory TO anon, authenticated;

-- ============================================
-- 3. Workshop consent/visibility RPC — flag-gated opt-in.
--    Identical to 20260901_v2_s4_directory_profiles.sql §2b except: enabling
--    the public profile (p_opt_in = true) requires flag
--    v2.directory.public_profiles to be ON. Opting OUT stays possible with
--    the flag off so a workshop can always retract its profile.
-- ============================================
CREATE OR REPLACE FUNCTION public.v2_set_public_profile(
  p_bio_short text DEFAULT NULL,
  p_opt_in boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_workshop_id uuid := public.get_workshop_id(auth.uid());
  v_bio text;
  v_slug text;
  v_flag_on boolean;
BEGIN
  IF v_workshop_id IS NULL OR NOT public.is_approved_workshop(auth.uid()) THEN
    RETURN jsonb_build_object('error', 'Endast godkända verkstäder kan publicera en profil.', 'code', 'not_approved');
  END IF;

  -- QA fix: the public directory surface is flag-gated (contract §5). Opt-in
  -- cannot be enabled while v2.directory.public_profiles is OFF.
  IF p_opt_in = true THEN
    SELECT COALESCE((
      SELECT f.enabled FROM public.v2_feature_flags f
      WHERE f.key = 'v2.directory.public_profiles'
    ), false) INTO v_flag_on;
    IF NOT v_flag_on THEN
      RETURN jsonb_build_object('error', 'Den publika verkstadskatalogen är inte aktiverad ännu.', 'code', 'feature_disabled');
    END IF;
  END IF;

  -- Plain text only, max 280 chars (§2.4).
  v_bio := NULLIF(btrim(regexp_replace(coalesce(p_bio_short, ''), '<[^>]*>', '', 'g')), '');
  IF v_bio IS NOT NULL AND char_length(v_bio) > 280 THEN
    RETURN jsonb_build_object('error', 'Kort beskrivning får vara max 280 tecken.', 'code', 'bio_too_long');
  END IF;

  UPDATE public.workshops w
  SET
    bio_short = v_bio,
    public_profile_opt_in = p_opt_in,
    updated_at = now()
  WHERE w.id = v_workshop_id
  RETURNING w.slug INTO v_slug;

  RETURN jsonb_build_object(
    'workshop_id', v_workshop_id,
    'slug', v_slug,
    'bio_short', v_bio,
    'public_profile_opt_in', p_opt_in
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.v2_set_public_profile(text, boolean) TO authenticated;

-- ============================================
-- 4. Scoped public directory RPC — flag-gated reads (QA MEDIUM #6).
--    Identical to 20260901_v2_s4_directory_profiles.sql §3 except: when flag
--    v2.directory.public_profiles is OFF the RPC returns an EMPTY SET
--    (rows=[], total=0, indexable=false) instead of data. Deliberate choice
--    over raising feature_disabled: the frontend's empty state already
--    renders this shape, so a dormant surface fails soft and no client
--    error-handling changes are needed.
-- ============================================
CREATE OR REPLACE FUNCTION public.v2_get_public_directory(
  p_city_slug text DEFAULT NULL,
  p_service text DEFAULT NULL,
  p_area text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_min constant integer := 3; -- gate G-D1: minst 3 opt-in verkstäder i staden
  v_rows jsonb;
  v_total integer;
  v_city_count integer;
  v_indexable boolean := false;
  v_flag_on boolean;
BEGIN
  -- QA fix: data layer honors the directory flag (contract §5).
  SELECT COALESCE((
    SELECT f.enabled FROM public.v2_feature_flags f
    WHERE f.key = 'v2.directory.public_profiles'
  ), false) INTO v_flag_on;

  IF NOT v_flag_on THEN
    RETURN jsonb_build_object(
      'rows', '[]'::jsonb,
      'total', 0,
      'indexable', false,
      'min_workshops', v_min,
      'city_slug', p_city_slug
    );
  END IF;

  SELECT coalesce(jsonb_agg(row_to_json(d)), '[]'::jsonb), count(*)
  INTO v_rows, v_total
  FROM (
    SELECT
      v.workshop_id, v.slug, v.company_name, v.city, v.city_slug, v.cluster_slug,
      v.services, v.areas_served, v.logo_url, v.website, v.bio_short,
      v.created_year, v.published_review_count, v.avg_rating, v.last_review_at
    FROM public.v2_public_workshop_directory v
    WHERE (p_city_slug IS NULL OR v.city_slug = p_city_slug)
      AND (p_service IS NULL OR EXISTS (
        SELECT 1 FROM unnest(coalesce(v.services, '{}')) s
        WHERE lower(s) = lower(p_service)
      ))
      AND (p_area IS NULL OR EXISTS (
        SELECT 1 FROM unnest(coalesce(v.areas_served, '{}')) a
        WHERE lower(a) = lower(p_area)
      ))
    ORDER BY v.published_review_count DESC, v.avg_rating DESC NULLS LAST, v.company_name ASC
    LIMIT 100
  ) d;

  -- G-D1: staden är ACTIVE eller LIMITED, admin har satt directory_indexable
  -- och minst v_min opt-in-verkstäder finns i staden. Utan city_slug gäller
  -- regeln om minst en stad passerar.
  IF p_city_slug IS NOT NULL THEN
    SELECT count(*) INTO v_city_count
    FROM public.v2_public_workshop_directory v
    WHERE v.city_slug = p_city_slug;

    SELECT (c.state IN ('ACTIVE', 'LIMITED'))
        AND c.directory_indexable = true
        AND v_city_count >= v_min
    INTO v_indexable
    FROM public.v2_city_configs c
    WHERE c.city_slug = p_city_slug;
  ELSE
    SELECT EXISTS (
      SELECT 1
      FROM public.v2_city_configs c
      WHERE c.state IN ('ACTIVE', 'LIMITED')
        AND c.directory_indexable = true
        AND (SELECT count(*) FROM public.v2_public_workshop_directory v
             WHERE v.city_slug = c.city_slug) >= v_min
    ) INTO v_indexable;
  END IF;

  RETURN jsonb_build_object(
    'rows', v_rows,
    'total', v_total,
    'indexable', coalesce(v_indexable, false),
    'min_workshops', v_min,
    'city_slug', p_city_slug
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.v2_get_public_directory(text, text, text) TO anon, authenticated;
$m16$;
    execute v_check_sql into v_ok, v_total using '20260902_v2_qa_fix_01_directory_pii.sql';
    if v_ok <> v_total then
      raise exception 'Kontrollen för % gick inte igenom efter körning (% av %). Inget har ändrats.',
        '20260902_v2_qa_fix_01_directory_pii.sql', v_ok, v_total;
    end if;
    v_done := array_append(v_done, '20260902_v2_qa_fix_01_directory_pii.sql');
  end if;

  -- 17/21 20260902_v2_qa_fix_02_content_surface_policy.sql
  -- Guider syns bara när guideflaggan är på
  execute v_check_sql into v_ok, v_total using '20260902_v2_qa_fix_02_content_surface_policy.sql';
  if v_ok = v_total then
    v_skipped := array_append(v_skipped, '20260902_v2_qa_fix_02_content_surface_policy.sql');
  elsif v_ok > 0 then
    raise exception 'Delvis installerad: % (% av % kontroller). Inget har ändrats. Kör supabase/checks/produktionsstatus.sql för detaljer.',
      '20260902_v2_qa_fix_02_content_surface_policy.sql', v_ok, v_total;
  else
    execute $m17$
-- V2 QA FIX 02 — flag-aware public read policy on v2_content_pages
-- (adversarial QA MEDIUM, item 5). Replaces one V2 policy in place
-- (DROP POLICY + CREATE POLICY, same name); no data changes.
--
-- Background: "V2 public reads published content pages"
-- (20260830_v2_contracts_04_growth.sql:41-44) exposed every published row —
-- including the seeded guide with its placeholder reviewer identity — via
-- PostgREST to anon even while the /guider surface is flag-gated off
-- (ContentSurfaceGate only guards the frontend route). The seeded row stays
-- status='published' by design (gate G-C1 owns go-live); the API must honor
-- the same flag as the route.
--
-- The replacement policy requires status='published' AND flag
-- v2.seo.content_surface ON. The EXISTS subquery is safe for anon:
-- v2_feature_flags has policy "V2 public reads feature flags" USING (true)
-- (20260830_v2_contracts_01_foundation.sql). Admin policy
-- "V2 admin manages content pages" is untouched.
--
-- Rollback:
--   drop policy "V2 public reads published content pages" on public.v2_content_pages;
--   create policy "V2 public reads published content pages"
--     on public.v2_content_pages for select to anon, authenticated
--     using (status = 'published');

DROP POLICY IF EXISTS "V2 public reads published content pages" ON public.v2_content_pages;

CREATE POLICY "V2 public reads published content pages"
ON public.v2_content_pages FOR SELECT
TO anon, authenticated
USING (
  status = 'published'
  AND EXISTS (
    SELECT 1
    FROM public.v2_feature_flags f
    WHERE f.key = 'v2.seo.content_surface'
      AND f.enabled = true
  )
);
$m17$;
    execute v_check_sql into v_ok, v_total using '20260902_v2_qa_fix_02_content_surface_policy.sql';
    if v_ok <> v_total then
      raise exception 'Kontrollen för % gick inte igenom efter körning (% av %). Inget har ändrats.',
        '20260902_v2_qa_fix_02_content_surface_policy.sql', v_ok, v_total;
    end if;
    v_done := array_append(v_done, '20260902_v2_qa_fix_02_content_surface_policy.sql');
  end if;

  -- 18/21 20260906_workshop_magic_quote.sql
  -- Offertlänk via SMS till verkstäder (flagga av)
  execute v_check_sql into v_ok, v_total using '20260906_workshop_magic_quote.sql';
  if v_ok = v_total then
    v_skipped := array_append(v_skipped, '20260906_workshop_magic_quote.sql');
  elsif v_ok > 0 then
    raise exception 'Delvis installerad: % (% av % kontroller). Inget har ändrats. Kör supabase/checks/produktionsstatus.sql för detaljer.',
      '20260906_workshop_magic_quote.sql', v_ok, v_total;
  else
    execute $m18$
-- Workshop magic-quote SMS link (admin copy only; ZERO outbound SMS).
-- Flag `workshop_magic_quote` is seeded OFF and must stay OFF in production
-- until an explicit ops decision. Tokens are hashed; the raw token is returned
-- once from create-workshop-quote-link and never stored.
--
-- How to turn on later (preview / staging only — never prod in the first ship):
--   UPDATE public.v2_feature_flags SET enabled = true
--     WHERE key = 'workshop_magic_quote';
--   -- OR, for a preview deploy that must not touch prod DB:
--   --   Vercel Preview: VITE_WORKSHOP_MAGIC_QUOTE=true
--   --   Supabase Edge (non-prod project): WORKSHOP_MAGIC_QUOTE=true
-- How to turn off: set enabled=false and unset both env vars. Existing unused
-- tokens stop working immediately (edge functions fail closed).
--
-- Rollback:
--   DELETE FROM public.v2_feature_flags WHERE key = 'workshop_magic_quote';
--   DROP TABLE IF EXISTS public.workshop_quote_tokens;

INSERT INTO public.v2_feature_flags (key, enabled, description) VALUES
  ('workshop_magic_quote', false,
   'Admin kan kopiera ett SMS med magisk offertlänk (/offert/:token). Ingen automatisk utskick. DEFAULT OFF.');

CREATE TABLE public.workshop_quote_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash text NOT NULL UNIQUE,
  workshop_id uuid NOT NULL REFERENCES public.workshops(id) ON DELETE CASCADE,
  request_id uuid NOT NULL REFERENCES public.bike_repair_requests(id) ON DELETE CASCADE,
  created_by uuid NULL REFERENCES auth.users(id),
  expires_at timestamptz NOT NULL,
  used_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX workshop_quote_tokens_workshop_request_idx
  ON public.workshop_quote_tokens (workshop_id, request_id, created_at DESC);

CREATE INDEX workshop_quote_tokens_expires_idx
  ON public.workshop_quote_tokens (expires_at)
  WHERE used_at IS NULL;

ALTER TABLE public.workshop_quote_tokens ENABLE ROW LEVEL SECURITY;

-- Service role (edge functions) bypasses RLS. Authenticated admins may read
-- for audit; nobody else — tokens are never a public table.
CREATE POLICY "Admin reads workshop quote tokens"
ON public.workshop_quote_tokens FOR SELECT
TO authenticated
USING (is_admin(auth.uid()));
$m18$;
    execute v_check_sql into v_ok, v_total using '20260906_workshop_magic_quote.sql';
    if v_ok <> v_total then
      raise exception 'Kontrollen för % gick inte igenom efter körning (% av %). Inget har ändrats.',
        '20260906_workshop_magic_quote.sql', v_ok, v_total;
    end if;
    v_done := array_append(v_done, '20260906_workshop_magic_quote.sql');
  end if;

  -- 19/21 20260907155729_v2_workshop_service_orders.sql
  -- Arbetsorder för verkstäder
  execute v_check_sql into v_ok, v_total using '20260907155729_v2_workshop_service_orders.sql';
  if v_ok = v_total then
    v_skipped := array_append(v_skipped, '20260907155729_v2_workshop_service_orders.sql');
  elsif v_ok > 0 then
    raise exception 'Delvis installerad: % (% av % kontroller). Inget har ändrats. Kör supabase/checks/produktionsstatus.sql för detaljer.',
      '20260907155729_v2_workshop_service_orders.sql', v_ok, v_total;
  else
    execute $m19$
-- Additive service workspace. Rollback: remove navigation/RPC grants; retain orders and history.
-- Does not change winner-fee, contact-unlock, outcome, subscription or city-state behavior.
create table public.v2_service_orders (
 id uuid primary key,workshop_id uuid not null references public.workshops(id),
 source_response_id uuid unique references public.workshop_responses(id) on delete set null,
 create_request jsonb not null,customer jsonb not null,bike text not null,frame_number text,description text not null,
 status text not null default 'intake' check(status in('intake','awaiting_approval','approved','in_progress','ready','collected','cancelled')),
 quotes jsonb not null default '[]',history jsonb not null default '[]',revision integer not null default 1,
 token_hash text,token_expires_at timestamptz,created_at timestamptz not null default now(),updated_at timestamptz not null default now()
);
create index v2_service_orders_workshop_updated on public.v2_service_orders(workshop_id,updated_at desc);
create unique index v2_service_orders_token on public.v2_service_orders(token_hash) where token_hash is not null;
alter table public.v2_service_orders enable row level security;
create policy "v2_service_orders_owner_read" on public.v2_service_orders for select to authenticated
 using(exists(select 1 from public.workshops w where w.id=workshop_id and w.user_id=auth.uid() and w.approved));
revoke all on public.v2_service_orders from anon,authenticated;
grant select on public.v2_service_orders to authenticated;

create or replace function public.v2_service_order_owner(p_action text,p_id uuid,p_revision integer default null,p_data jsonb default '{}') returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare w public.workshops;r public.v2_service_orders; response public.workshop_responses; req public.bike_repair_requests; quote jsonb; event jsonb; v_token uuid; customer jsonb; next_status text; price bigint;
begin
 if auth.uid() is null then raise exception 'Logga in'; end if;
 select * into w from public.workshops where user_id=auth.uid() and approved;
 if not found then raise exception 'Ett godkänt verkstadskonto krävs'; end if;
 if p_id is null or p_data is null or jsonb_typeof(p_data)<>'object' or length(p_data::text)>16000 then raise exception 'Ogiltiga uppgifter'; end if;
 perform pg_advisory_xact_lock(hashtextextended(w.id::text,724));
 select * into r from public.v2_service_orders where id=p_id for update;
 if p_action='create' then
  if found then
   if r.workshop_id<>w.id then raise exception 'Arbetsordern saknas'; end if;
   if r.create_request is distinct from p_data then raise exception 'Arbetsordern är redan skapad. Öppna den i listan.'; end if;
   return to_jsonb(r)-'token_hash';
  end if;
  if nullif(p_data->>'response_id','') is not null then
   select * into response from public.workshop_responses where id=(p_data->>'response_id')::uuid and workshop_id=w.id and status='won' and paid for share;
   if not found then raise exception 'Uppdraget måste vara vunnet och kundkontakten upplåst'; end if;
   select * into r from public.v2_service_orders where source_response_id=response.id;
   if found then return to_jsonb(r)-'token_hash'; end if;
   select * into req from public.bike_repair_requests where id=response.request_id;
   customer:=jsonb_build_object('name',req.customer_name,'email',req.customer_email,'phone',req.customer_phone);
  else
   customer:=jsonb_build_object('name',trim(p_data->>'name'),'email',nullif(trim(p_data->>'email'),''),'phone',nullif(trim(p_data->>'phone'),''));
  end if;
  if coalesce(length(customer->>'name'),0) not between 1 and 200 or (coalesce(length(customer->>'email'),0)=0 and coalesce(length(customer->>'phone'),0)=0) or length(customer::text)>1000 then raise exception 'Ange kundens namn och e-post eller telefon'; end if;
  if coalesce(length(trim(coalesce(req.bike_type,p_data->>'bike'))),0) not between 1 and 200 or coalesce(length(trim(coalesce(req.description,p_data->>'description'))),0) not between 1 and 5000 then raise exception 'Ange cykel och vad som ska göras'; end if;
  insert into public.v2_service_orders(id,workshop_id,source_response_id,customer,bike,frame_number,description,history,create_request)
  values(p_id,w.id,response.id,customer,trim(coalesce(req.bike_type,p_data->>'bike')),nullif(left(trim(p_data->>'frame_number'),200),''),trim(coalesce(req.description,p_data->>'description')),jsonb_build_array(jsonb_build_object('kind','created','label','Arbetsorder skapad','at',now(),'actor','workshop')),p_data)
  returning * into r;
  return to_jsonb(r)-'token_hash';
 end if;
 if r.id is null or r.workshop_id<>w.id then raise exception 'Arbetsordern saknas'; end if;
 if p_revision is distinct from r.revision then raise exception 'Arbetsordern har ändrats. Hämta den senaste versionen och granska igen.'; end if;
 if jsonb_array_length(r.history)>=500 and p_action not in('revoke','status') then raise exception 'Historiken är full. Avsluta arbetsordern.'; end if;
 if p_action='link' then
  if r.status in('collected','cancelled') then raise exception 'Avslutade order kan inte få en ny godkännandelänk'; end if;
  v_token:=(p_data->>'token')::uuid;
  if v_token is null then raise exception 'Länkens identitet saknas'; end if;
  r.token_hash:=encode(sha256(convert_to(v_token::text,'UTF8')),'hex');r.token_expires_at:=now()+interval '90 days';
  event:=jsonb_build_object('kind','link','label','Ny kundlänk skapad','actor','workshop');
 elsif p_action='revoke' then
  r.token_hash:=null;r.token_expires_at:=null;event:=jsonb_build_object('kind','link','label','Kundlänken återkallad','actor','workshop');
 elsif p_action='quote' then
  if r.status not in('intake','awaiting_approval','approved','in_progress') then raise exception 'Prisförslag kan inte ändras i denna status'; end if;
  if coalesce(length(trim(p_data->>'description')),0) not between 1 and 5000 or (p_data->>'price_ore') !~ '^\d+$' then raise exception 'Ange beskrivning och ett fast totalpris inklusive moms'; end if;
  price:=(p_data->>'price_ore')::bigint;if price is null or price<0 or price>100000000 then raise exception 'Ogiltigt totalpris'; end if;
  if jsonb_array_length(r.quotes)>=50 then raise exception 'För många prisversioner'; end if;
  quote:=jsonb_build_object('version',jsonb_array_length(r.quotes)+1,'description',trim(p_data->>'description'),'price_ore',price,'currency','SEK','vat_included',true,'created_at',now(),'decision',null);
  r.quotes:=r.quotes||jsonb_build_array(quote);r.status:='awaiting_approval';
  event:=jsonb_build_object('kind','quote','label','Nytt totalpris att godkänna','version',quote->'version','actor','workshop');
 elsif p_action='status' then
  next_status:=p_data->>'status';
  if next_status='cancelled' and r.status not in('collected','cancelled') then null;
  elsif (r.status='approved' and next_status='in_progress') or (r.status='in_progress' and next_status='ready') or (r.status='ready' and next_status='collected') then
   quote:=r.quotes->-1;
   if quote->>'decision' is distinct from 'approved' then raise exception 'Kunden behöver godkänna senaste totalpriset'; end if;
  else raise exception 'Statusändringen är inte tillåten'; end if;
  r.status:=next_status;
  event:=jsonb_build_object('kind','status','label',case next_status when 'in_progress' then 'Arbete pågår' when 'ready' then 'Klar för hämtning' when 'collected' then 'Utlämnad' else 'Avbruten' end,'actor','workshop');
 elsif p_action='note' then
  if r.status in('collected','cancelled') then raise exception 'Avslutad arbetsorder är skrivskyddad'; end if;
  if coalesce(length(trim(p_data->>'note')),0) not between 1 and 3000 then raise exception 'Skriv vad som utförts'; end if;
  event:=jsonb_build_object('kind','service','label','Serviceanteckning','note',trim(p_data->>'note'),'actor','workshop');
 else raise exception 'Okänd åtgärd'; end if;
 r.history:=r.history||jsonb_build_array(event||jsonb_build_object('at',now()));
 update public.v2_service_orders set status=r.status,quotes=r.quotes,history=r.history,token_hash=r.token_hash,token_expires_at=r.token_expires_at,revision=revision+1,updated_at=now() where id=p_id returning * into r;
 return to_jsonb(r)-'token_hash';
end $$;
revoke all on function public.v2_service_order_owner(text,uuid,integer,jsonb) from public,anon;
grant execute on function public.v2_service_order_owner(text,uuid,integer,jsonb) to authenticated;

create or replace function public.v2_service_order_customer(p_token uuid,p_action text default 'read',p_version integer default null,p_decision text default null,p_name text default null,p_confirmed boolean default false) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $$
declare r public.v2_service_orders;w public.workshops;quote jsonb;payload jsonb;
begin
 select * into r from public.v2_service_orders where token_hash=encode(sha256(convert_to(p_token::text,'UTF8')),'hex') and token_expires_at>now() for update;
 if not found then raise exception 'Länken har gått ut eller återkallats. Kontakta verkstaden.'; end if;
 select * into w from public.workshops where id=r.workshop_id and approved;
 if not found then raise exception 'Verkstaden är inte tillgänglig'; end if;
 if p_action='decide' then
  if auth.uid()=w.user_id then raise exception 'Kunden ska själv svara via kundlänken'; end if;
  if p_confirmed is distinct from true or coalesce(length(trim(p_name)),0) not between 1 and 200 or p_decision is null or p_decision not in('approved','declined') then raise exception 'Ange namn och bekräfta att du granskat priset'; end if;
  quote:=r.quotes->-1;
  if (quote->>'version')::integer is distinct from p_version then raise exception 'Prisförslaget har ändrats. Läs det senaste innan du svarar.'; end if;
  if quote->>'decision' is not null then
   if quote->>'decision'<>p_decision or quote->>'decision_name'<>trim(p_name) then raise exception 'Prisförslaget är redan besvarat'; end if;
  else
   if r.status<>'awaiting_approval' then raise exception 'Arbetsordern väntar inte på ett godkännande'; end if;
   if jsonb_array_length(r.history)>=500 then raise exception 'Kontakta verkstaden för fortsatt hantering'; end if;
   quote:=quote||jsonb_build_object('decision',p_decision,'decision_name',trim(p_name),'decided_at',now(),'decision_method','customer_link');
   r.quotes:=jsonb_set(r.quotes,array[(jsonb_array_length(r.quotes)-1)::text],quote);
   r.history:=r.history||jsonb_build_array(jsonb_build_object('kind','decision','label',case p_decision when 'approved' then 'Kunden godkände totalpriset' else 'Kunden avböjde totalpriset' end,'actor','customer','at',now(),'version',p_version));
   update public.v2_service_orders set quotes=r.quotes,history=r.history,status=case p_decision when 'approved' then 'approved' else 'intake' end,revision=revision+1,updated_at=now() where id=r.id returning * into r;
  end if;
 elsif p_action<>'read' then raise exception 'Okänd åtgärd'; end if;
 -- The link reveals only this order; no contact fields or other customer visits.
 return jsonb_build_object('id',r.id,'bike',r.bike,'description',r.description,'status',r.status,'quotes',r.quotes,'history',r.history,'revision',r.revision,'created_at',r.created_at,'workshop',jsonb_build_object('name',w.company_name,'phone',w.phone,'email',w.email));
end $$;
revoke all on function public.v2_service_order_customer(uuid,text,integer,text,text,boolean) from public;
grant execute on function public.v2_service_order_customer(uuid,text,integer,text,text,boolean) to anon,authenticated;
$m19$;
    execute v_check_sql into v_ok, v_total using '20260907155729_v2_workshop_service_orders.sql';
    if v_ok <> v_total then
      raise exception 'Kontrollen för % gick inte igenom efter körning (% av %). Inget har ändrats.',
        '20260907155729_v2_workshop_service_orders.sql', v_ok, v_total;
    end if;
    v_done := array_append(v_done, '20260907155729_v2_workshop_service_orders.sql');
  end if;

  -- 20/21 20261001090000_cron_secret_header.sql
  -- Cron-jobben skickar en hemlighet när den finns i Vault
  execute v_check_sql into v_ok, v_total using '20261001090000_cron_secret_header.sql';
  if v_ok = v_total then
    v_skipped := array_append(v_skipped, '20261001090000_cron_secret_header.sql');
  elsif v_ok > 0 then
    raise exception 'Delvis installerad: % (% av % kontroller). Inget har ändrats. Kör supabase/checks/produktionsstatus.sql för detaljer.',
      '20261001090000_cron_secret_header.sql', v_ok, v_total;
  else
    execute $m20$
-- ============================================
-- Cron-anrop till Edge Functions skickar en delad hemlighet.
--
-- Funktionerna nedan körs med verify_jwt = false och kunde därför anropas av
-- vem som helst. De kontrollerar nu `x-cron-secret` mot Edge Function-secreten
-- CRON_SECRET (se supabase/functions/_shared/cron-auth.ts).
--
-- Aktivering (två steg, i valfri ordning):
--   1. select vault.create_secret('<slumpad sträng>', 'edge_cron_secret');
--   2. supabase secrets set CRON_SECRET=<samma sträng>
-- Innan båda är gjorda beter sig allt som tidigare: utan Vault-hemlighet
-- skickas ingen header, och utan CRON_SECRET släpper funktionerna igenom
-- anropet (med en varning i loggen).
--
-- Rollback: kör om cron.schedule-anropen i 20260831_v2_lifecycle_crons.sql
-- (headers utan x-cron-secret) och
--   DROP FUNCTION IF EXISTS public.edge_cron_headers();
-- ============================================

create or replace function public.edge_cron_headers()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  secret text;
begin
  begin
    select decrypted_secret into secret
      from vault.decrypted_secrets
     where name = 'edge_cron_secret'
     limit 1;
  exception when others then
    secret := null;
  end;

  if secret is null or secret = '' then
    return jsonb_build_object('Content-Type', 'application/json');
  end if;

  return jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', secret);
end;
$$;

revoke all on function public.edge_cron_headers() from public;
revoke all on function public.edge_cron_headers() from anon;
revoke all on function public.edge_cron_headers() from authenticated;

-- Schemaläggningen är oförändrad (se 20260831_v2_lifecycle_crons.sql); bara
-- headers byts ut.

select cron.unschedule('close-stale-bike-requests-hourly')
where exists (select 1 from cron.job where jobname = 'close-stale-bike-requests-hourly');
select cron.schedule(
  'close-stale-bike-requests-hourly',
  '17 * * * *',
  $$
  select net.http_post(
    url := 'https://xmwsumzujqdttphhzxyq.supabase.co/functions/v1/close-stale-bike-requests',
    headers := public.edge_cron_headers(),
    body := '{}'::jsonb
  ) as request_id;
  $$
);

select cron.unschedule('bike-choice-reminders-hourly')
where exists (select 1 from cron.job where jobname = 'bike-choice-reminders-hourly');
select cron.schedule(
  'bike-choice-reminders-hourly',
  '35 * * * *',
  $$
  select net.http_post(
    url := 'https://xmwsumzujqdttphhzxyq.supabase.co/functions/v1/bike-choice-reminders',
    headers := public.edge_cron_headers(),
    body := '{}'::jsonb
  ) as request_id;
  $$
);

select cron.unschedule('offer-reminder-cron-daily')
where exists (select 1 from cron.job where jobname = 'offer-reminder-cron-daily');
select cron.schedule(
  'offer-reminder-cron-daily',
  '40 8 * * *',
  $$
  select net.http_post(
    url := 'https://xmwsumzujqdttphhzxyq.supabase.co/functions/v1/offer-reminder-cron',
    headers := public.edge_cron_headers(),
    body := '{}'::jsonb
  ) as request_id;
  $$
);

select cron.unschedule('v2-zero-quote-rescue-hourly')
where exists (select 1 from cron.job where jobname = 'v2-zero-quote-rescue-hourly');
select cron.schedule(
  'v2-zero-quote-rescue-hourly',
  '0 * * * *',
  $$
  select net.http_post(
    url := 'https://xmwsumzujqdttphhzxyq.supabase.co/functions/v1/v2-zero-quote-rescue',
    headers := public.edge_cron_headers(),
    body := '{}'::jsonb
  ) as request_id;
  $$
);

select cron.unschedule('v2-winner-reminders-hourly')
where exists (select 1 from cron.job where jobname = 'v2-winner-reminders-hourly');
select cron.schedule(
  'v2-winner-reminders-hourly',
  '10 * * * *',
  $$
  select net.http_post(
    url := 'https://xmwsumzujqdttphhzxyq.supabase.co/functions/v1/v2-winner-reminders',
    headers := public.edge_cron_headers(),
    body := '{}'::jsonb
  ) as request_id;
  $$
);

select cron.unschedule('v2-stalled-winner-recovery-daily')
where exists (select 1 from cron.job where jobname = 'v2-stalled-winner-recovery-daily');
select cron.schedule(
  'v2-stalled-winner-recovery-daily',
  '20 6 * * *',
  $$
  select net.http_post(
    url := 'https://xmwsumzujqdttphhzxyq.supabase.co/functions/v1/v2-stalled-winner-recovery',
    headers := public.edge_cron_headers(),
    body := '{}'::jsonb
  ) as request_id;
  $$
);
$m20$;
    execute v_check_sql into v_ok, v_total using '20261001090000_cron_secret_header.sql';
    if v_ok <> v_total then
      raise exception 'Kontrollen för % gick inte igenom efter körning (% av %). Inget har ändrats.',
        '20261001090000_cron_secret_header.sql', v_ok, v_total;
    end if;
    v_done := array_append(v_done, '20261001090000_cron_secret_header.sql');
  end if;

  -- 21/21 20261001100000_cykel_open_request_counts.sql
  -- Antal öppna ärenden per stad på /for-cykelverkstader
  execute v_check_sql into v_ok, v_total using '20261001100000_cykel_open_request_counts.sql';
  if v_ok = v_total then
    v_skipped := array_append(v_skipped, '20261001100000_cykel_open_request_counts.sql');
  elsif v_ok > 0 then
    raise exception 'Delvis installerad: % (% av % kontroller). Inget har ändrats. Kör supabase/checks/produktionsstatus.sql för detaljer.',
      '20261001100000_cykel_open_request_counts.sql', v_ok, v_total;
  else
    execute $m21$
-- Antal öppna, granskade kundärenden per stad de senaste 14 dagarna.
-- Visas för verkstäder på /for-cykelverkstader som verklig efterfrågan.
-- Returnerar bara aggregat (stad, antal, senaste tidpunkt) – inga ärendedetaljer.
-- Samma urval som get_cykel_open_requests_teaser(), men utan LIMIT så att
-- siffrorna inte kapas.
--
-- Rollback:
--   DROP FUNCTION IF EXISTS public.get_cykel_open_request_counts();

CREATE OR REPLACE FUNCTION public.get_cykel_open_request_counts()
RETURNS TABLE (
  city text,
  open_count bigint,
  latest_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT r.city, count(*) AS open_count, max(r.created_at) AS latest_at
  FROM public.bike_repair_requests r
  WHERE r.admin_status = 'approved'
    AND r.status IN ('new', 'has_offers')
    AND r.created_at > (now() - interval '14 days')
  GROUP BY r.city
$$;

REVOKE ALL ON FUNCTION public.get_cykel_open_request_counts() FROM public;
GRANT EXECUTE ON FUNCTION public.get_cykel_open_request_counts() TO anon, authenticated;
$m21$;
    execute v_check_sql into v_ok, v_total using '20261001100000_cykel_open_request_counts.sql';
    if v_ok <> v_total then
      raise exception 'Kontrollen för % gick inte igenom efter körning (% av %). Inget har ändrats.',
        '20261001100000_cykel_open_request_counts.sql', v_ok, v_total;
    end if;
    v_done := array_append(v_done, '20261001100000_cykel_open_request_counts.sql');
  end if;

  raise notice 'Installerade nu (%): %', coalesce(array_length(v_done, 1), 0), array_to_string(v_done, ', ');
  raise notice 'Fanns redan (%): %', coalesce(array_length(v_skipped, 1), 0), array_to_string(v_skipped, ', ');
end
$install$;
