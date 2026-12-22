-- GENERERAD av scripts/db/build-install.mjs från supabase/install/manifest.json.
-- Ändra manifestet och kör `bun run db:install:build`, inte den här filen.
--
-- Produktionsstatus för databasen. Läser bara, ändrar ingenting.
--
-- Klistra in hela filen i Supabase → SQL Editor och kör. Svaret är en tabell:
--   1 migration      en rad per migration som Lovable inte har kört:
--                    Installerad, Saknas eller Delvis (med det som saknas)
--   2 cron-jobb      varje schemalagt jobb i databasen
--   3 cron-hemlighet om edge_cron_secret finns i Vault (värdet visas inte)
--   4 stad           godkända verkstäder per stad och stadens V2-status
--
-- Se docs/v2/INSTALL.md.

with checks(fil, t, o) as (
  values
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
),
evaluated as (
  select fil, t, o, case t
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
    end as finns
  from checks
),
per_file as (
  select
    fil,
    count(*) as kontroller,
    count(*) filter (where finns) as klara,
    string_agg(t || ' ' || o, '; ' order by t, o) filter (where not finns) as saknas
  from evaluated
  group by fil
)
select
  '1 migration' as avsnitt,
  fil as namn,
  case
    when klara = kontroller then 'Installerad'
    when klara = 0 then 'Saknas'
    else 'Delvis'
  end as status,
  case when klara = kontroller then null else left(saknas, 400) end as detalj
from per_file
union all
select
  '2 cron-jobb',
  j.jobname,
  case when j.active then 'Aktiv' else 'Pausad' end,
  j.schedule || '  ' || left(regexp_replace(j.command, '\s+', ' ', 'g'), 160)
from cron.job j
union all
select
  '3 cron-hemlighet',
  'edge_cron_secret i Vault',
  case when exists (select 1 from vault.secrets s where s.name = 'edge_cron_secret')
    then 'Finns' else 'Saknas' end,
  'Behövs först när CRON_SECRET är satt för edge-funktionerna.'
union all
-- Underlag för stadsstatus: när V2 är installerat styr v2_city_configs om nya
-- ärenden godkänns automatiskt (se docs/v2/INSTALL.md).
select
  '4 stad',
  w.city,
  count(*) filter (where w.approved)
    || case when count(*) filter (where w.approved) = 1 then ' godkänd verkstad' else ' godkända verkstäder' end,
  case
    when to_regclass('public.v2_city_configs') is null then 'V2 ej installerat: gammal regel (aktiv verkstad senaste 30 dagarna)'
    else coalesce(
      'V2-status: ' || nullif((xpath('/row/s/text()', query_to_xml(
        format('select state || '' (auto: '' || auto_approve_requests || '')'' as s from public.v2_city_configs where city_name = %L', w.city),
        false, true, '')))[1]::text, ''),
      'V2-status saknas: gammal regel')
  end
from public.workshops w
where w.city is not null
group by w.city
order by 1, 2;
