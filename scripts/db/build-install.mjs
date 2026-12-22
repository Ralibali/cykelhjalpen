#!/usr/bin/env node
// Bygger två SQL-filer från supabase/install/manifest.json:
//
//   supabase/checks/produktionsstatus.sql
//     Läser bara. Visar per migration om den finns i databasen, vilka cron-jobb
//     som finns och om cron-hemligheten ligger i Vault.
//
//   supabase/install/installera-saknade-migrationer.sql
//     Ett enda DO-block. Kör varje migration i manifestet som inte redan finns,
//     i ordning. Går något fel rullas allt tillbaka. Går att köra flera gånger.
//
// Användning:
//   node scripts/db/build-install.mjs           # skriv filerna
//   node scripts/db/build-install.mjs --check   # exit 1 om filerna är inaktuella

import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const MANIFEST = join(ROOT, 'supabase', 'install', 'manifest.json')
const MIGRATIONS = join(ROOT, 'supabase', 'migrations')
const STATUS_OUT = join(ROOT, 'supabase', 'checks', 'produktionsstatus.sql')
const BUNDLE_OUT = join(ROOT, 'supabase', 'install', 'installera-saknade-migrationer.sql')

const CHECK_TYPES = new Set(['rel', 'fn', 'col', 'trg', 'cron', 'flag', 'gone_pol', 'fn_body', 'pol_body', 'data'])

const lit = (value) => `'${String(value).replaceAll("'", "''")}'`

/** SQL-uttryck som är sant när kontrollen går igenom. `t` och `o` är kolumner. */
const CHECK_EXPRESSION = `case t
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
    end`

function loadManifest() {
  const manifest = JSON.parse(readFileSync(MANIFEST, 'utf8'))
  const seen = new Set()
  for (const entry of manifest.migrations) {
    if (seen.has(entry.file)) throw new Error(`${entry.file} står två gånger i manifestet`)
    seen.add(entry.file)
    if (!existsSync(join(MIGRATIONS, entry.file))) throw new Error(`${entry.file} finns inte i supabase/migrations`)
    if (!entry.checks?.length) throw new Error(`${entry.file} saknar kontroller`)
    for (const check of entry.checks) {
      if (!CHECK_TYPES.has(check.type)) throw new Error(`${entry.file}: okänd kontrolltyp ${check.type}`)
    }
  }
  const sorted = [...manifest.migrations].map((m) => m.file)
  const expected = [...sorted].sort()
  if (sorted.join() !== expected.join()) throw new Error('Manifestet måste ligga i samma ordning som filnamnen')
  return manifest.migrations
}

function valuesList(entries, withFile) {
  const rows = []
  for (const entry of entries) {
    for (const check of entry.checks) {
      rows.push(withFile
        ? `    (${lit(entry.file)}, ${lit(check.type)}, ${lit(check.object)})`
        : `      (${lit(check.type)}, ${lit(check.object)})`)
    }
  }
  return rows.join(',\n')
}

function buildStatus(entries) {
  return `-- GENERERAD av scripts/db/build-install.mjs från supabase/install/manifest.json.
-- Ändra manifestet och kör \`bun run db:install:build\`, inte den här filen.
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
${valuesList(entries, true)}
),
evaluated as (
  select fil, t, o, ${CHECK_EXPRESSION} as finns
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
  j.schedule || '  ' || left(regexp_replace(j.command, '\\s+', ' ', 'g'), 160)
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
`
}

function buildBundle(entries) {
  const blocks = entries.map((entry, index) => {
    const sql = readFileSync(join(MIGRATIONS, entry.file), 'utf8').replace(/\s+$/, '')
    const tag = `$m${String(index + 1).padStart(2, '0')}$`
    if (sql.includes(tag) || sql.includes('$install$') || sql.includes('$checks$')) {
      throw new Error(`${entry.file} innehåller ${tag}, $install$ eller $checks$ och kan inte bäddas in`)
    }
    return `  -- ${index + 1}/${entries.length} ${entry.file}
  -- ${entry.what}
  execute v_check_sql into v_ok, v_total using ${lit(entry.file)};
  if v_ok = v_total then
    v_skipped := array_append(v_skipped, ${lit(entry.file)});
  elsif v_ok > 0 then
    raise exception 'Delvis installerad: % (% av % kontroller). Inget har ändrats. Kör supabase/checks/produktionsstatus.sql för detaljer.',
      ${lit(entry.file)}, v_ok, v_total;
  else
    execute ${tag}
${sql}
${tag};
    execute v_check_sql into v_ok, v_total using ${lit(entry.file)};
    if v_ok <> v_total then
      raise exception 'Kontrollen för % gick inte igenom efter körning (% av %). Inget har ändrats.',
        ${lit(entry.file)}, v_ok, v_total;
    end if;
    v_done := array_append(v_done, ${lit(entry.file)});
  end if;`
  })

  return `-- GENERERAD av scripts/db/build-install.mjs från supabase/install/manifest.json.
-- Ändra manifestet eller migrationerna och kör \`bun run db:install:build\`,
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
    select count(*) filter (where ${CHECK_EXPRESSION.replaceAll('\n', '\n    ')}), count(*)
    from (values
${valuesList(entries, true).replaceAll('\n    (', '\n      (').replace(/^    \(/, '      (')}
    ) c(fil, t, o)
    where fil = $1
  $checks$;
begin
${blocks.join('\n\n')}

  raise notice 'Installerade nu (%): %', coalesce(array_length(v_done, 1), 0), array_to_string(v_done, ', ');
  raise notice 'Fanns redan (%): %', coalesce(array_length(v_skipped, 1), 0), array_to_string(v_skipped, ', ');
end
$install$;
`
}

const entries = loadManifest()
const outputs = [
  [STATUS_OUT, buildStatus(entries)],
  [BUNDLE_OUT, buildBundle(entries)],
]

if (process.argv.includes('--check')) {
  const stale = outputs.filter(([path, content]) => !existsSync(path) || readFileSync(path, 'utf8') !== content)
  if (stale.length) {
    for (const [path] of stale) console.error(`Inaktuell: ${path.replace(`${ROOT}/`, '')}`)
    console.error('Kör: bun run db:install:build')
    process.exit(1)
  }
  console.log('Installationsfilerna stämmer med manifestet och migrationerna.')
} else {
  for (const [path, content] of outputs) writeFileSync(path, content)
  console.log(`Skrev ${outputs.map(([p]) => p.replace(`${ROOT}/`, '')).join(' och ')}`)
}
