#!/bin/sh
# Uso: supabase/tests/correr.sh   (requiere un PostgreSQL local; usa las variables PG* habituales)
set -e
cd "$(dirname "$0")"
DB="luxtor_prueba_$$"
createdb "$DB"
trap 'dropdb --force "$DB"; psql -qd postgres -c "drop role if exists anon" -c "drop role if exists authenticated"' EXIT
export PGOPTIONS="-c client_min_messages=notice"
psql -qX -v ON_ERROR_STOP=1 -d "$DB" -f simular_supabase.sql $(for f in ../migrations/*.sql; do echo "-f $f"; done) -f permisos.sql -f ventas.sql -f formularios.sql -f tecnicos.sql -o /dev/null
