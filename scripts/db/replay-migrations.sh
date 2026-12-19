#!/usr/bin/env bash
# Kör databasmigrationerna mot en tom Postgres med Supabase-stöd från
# scripts/db/supabase-stub.sql, och kontrollerar installationsfilerna.
#
#   1. Alla filer i supabase/migrations, i namnordning, var och en i en egen
#      transaktion. Produktionsstatus ska då visa allt som installerat.
#   2. Bara filerna Lovable har kört (namn med UUID), följt av
#      supabase/install/installera-saknade-migrationer.sql två gånger. Det är
#      så produktionen ser ut och så installationen ska gå till.
#   3. Databastesterna i supabase/tests/*.test.sql mot databasen från steg 2.
#      (Inte mot steg 1: där skriver GitHub-filerna över Lovables egna
#      versioner av samma funktioner, så den databasen liknar inte produktionen.)
#
# Anslutning via vanliga PG-variabler (PGHOST, PGPORT, PGUSER, PGPASSWORD).
# Användning: scripts/db/replay-migrations.sh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
MIGRATIONS="$ROOT/supabase/migrations"
STUB="$ROOT/scripts/db/supabase-stub.sql"
ROLES="$ROOT/scripts/db/supabase-roles.sql"
STATUS="$ROOT/supabase/checks/produktionsstatus.sql"
BUNDLE="$ROOT/supabase/install/installera-saknade-migrationer.sql"
LOVABLE_NAME='^[0-9]{14}_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.sql$'

psql_db() { PGOPTIONS='--client-min-messages=warning' psql -X -q -v ON_ERROR_STOP=1 -d "$1" "${@:2}"; }

# pg_cron och pg_net finns inte lokalt; stubben har deras scheman i stället.
strip_extensions() { sed -E 's/^[[:space:]]*create extension if not exists (pg_cron|pg_net)[^;]*;//I' "$1"; }

fresh_db() {
  psql_db postgres -c "drop database if exists $1" -c "create database $1" >/dev/null
  PGOPTIONS='--client-min-messages=error' psql -X -q -v ON_ERROR_STOP=1 -d "$1" -f "$STUB" >/dev/null
}

apply_file() {
  local db="$1" file="$2" out
  if ! out=$(strip_extensions "$file" | psql_db "$db" --single-transaction 2>&1); then
    echo "FEL i $(basename "$file"):"
    echo "$out" | grep -E 'ERROR|DETAIL|HINT|CONTEXT|LINE' | head -8 | sed 's/^/  /'
    return 1
  fi
}

assert_all_installed() {
  local db="$1" rows bad
  rows=$(psql_db "$db" -At -F '|' -f "$STATUS")
  bad=$(echo "$rows" | awk -F'|' '$1 == "1 migration" && $3 != "Installerad"')
  if [ -n "$bad" ]; then
    echo "Produktionsstatus visar migrationer som inte är installerade i $db:"
    echo "$bad" | sed 's/^/  /'
    return 1
  fi
  echo "  produktionsstatus: $(echo "$rows" | awk -F'|' '$1 == "1 migration"' | wc -l | tr -d ' ') migrationer installerade"
}

psql_db postgres -f "$ROLES" >/dev/null

echo "1. Alla migrationer i ordning"
fresh_db replay_all
count=0
for file in $(ls "$MIGRATIONS"/*.sql | sort); do
  apply_file replay_all "$file"
  count=$((count + 1))
done
echo "  $count filer gick igenom"
assert_all_installed replay_all

echo "2. Lovables migrationer + installationsfilen (två gånger)"
fresh_db replay_lovable
count=0
for file in $(ls "$MIGRATIONS"/*.sql | sort); do
  if basename "$file" | grep -Eq "$LOVABLE_NAME"; then
    apply_file replay_lovable "$file"
    count=$((count + 1))
  fi
done
echo "  $count Lovable-filer gick igenom"
for run in första andra; do
  out=$(strip_extensions "$BUNDLE" | PGOPTIONS='--client-min-messages=notice' psql -X -q -v ON_ERROR_STOP=1 -d replay_lovable 2>&1) \
    || { echo "$out" | grep -E 'ERROR|CONTEXT' | head -5; exit 1; }
  echo "  $run körningen: $(echo "$out" | grep -oE '(Installerade nu|Fanns redan) \([0-9]+\)' | tr '\n' ' ')"
done
assert_all_installed replay_lovable

echo "3. Databastester"
for test in "$ROOT"/supabase/tests/*.test.sql; do
  out=$(psql -X -q -v ON_ERROR_STOP=1 -d replay_lovable -f "$test" 2>&1) || {
    echo "FEL i $(basename "$test"):"
    echo "$out" | grep -E 'ERROR|TEST:|CONTEXT' | head -5 | sed 's/^/  /'
    exit 1
  }
  echo "  $(basename "$test"): $(echo "$out" | tail -1)"
done

echo "Klart."
