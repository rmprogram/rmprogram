#!/usr/bin/env bash
# Crea el usuario y la base de desarrollo en un PostgreSQL 16 local con pgvector.
set -euo pipefail
cd "$(dirname "$0")/.."
[ -f .env ] || cp .env.example .env
url=$(grep -E '^DATABASE_URL=' .env | cut -d= -f2-)
name=${url##*/}
run() { if [ "$(id -u)" = 0 ]; then su postgres -c "psql -v ON_ERROR_STOP=1 -tAc \"$1\""; else sudo -u postgres psql -v ON_ERROR_STOP=1 -tAc "$1"; fi; }
# Superusuario solo en desarrollo: hace falta para instalar la extensión vector.
[ "$(run "select 1 from pg_roles where rolname='vizora'")" = 1 ] || run "create role vizora login superuser password 'vizora'"
[ "$(run "select 1 from pg_database where datname='$name'")" = 1 ] || run "create database $name owner vizora"
echo "Base lista: $name"
