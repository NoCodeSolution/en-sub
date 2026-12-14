#!/usr/bin/env bash
# Создание пользователя и БД ensub на локальном PostgreSQL 16 (без Docker).
# Требует пароль суперпользователя postgres: PGPASSWORD=... ./scripts/db-init-local.sh
set -euo pipefail
PSQL="/c/Program Files/PostgreSQL/16/bin/psql.exe"
[ -x "$PSQL" ] || PSQL="psql"
"$PSQL" -U postgres -h 127.0.0.1 -v ON_ERROR_STOP=1 <<'SQL'
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'ensub') THEN
    CREATE ROLE ensub LOGIN PASSWORD 'ensub';
  END IF;
END
$$;
SELECT 'БД ensub ' || CASE WHEN EXISTS (SELECT FROM pg_database WHERE datname = 'ensub')
  THEN 'уже существует' ELSE 'создаётся' END;
SQL
"$PSQL" -U postgres -h 127.0.0.1 -tc "SELECT 1 FROM pg_database WHERE datname='ensub'" | grep -q 1 || \
  "$PSQL" -U postgres -h 127.0.0.1 -c "CREATE DATABASE ensub OWNER ensub"
echo "OK: роль и БД ensub готовы. Строка подключения: jdbc:postgresql://127.0.0.1:5432/ensub (user ensub)"
