#!/usr/bin/env bash
# Testa migrations e RLS num Postgres local (sem Supabase). Uso: bash supabase/tests/run.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
DB=${DB:-hp_test}
dropdb --if-exists "$DB" && createdb "$DB"
for f in supabase/tests/auth_stub.sql supabase/migrations/*.sql supabase/seed.sql supabase/tests/rls_test.sql; do
  psql -q -v ON_ERROR_STOP=1 -d "$DB" -f "$f"
done
