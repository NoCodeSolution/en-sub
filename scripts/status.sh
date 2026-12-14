#!/usr/bin/env bash
# Быстрый статус окружения и проекта (одна строка на проверку)
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ok() { echo "OK   $1"; }
bad() { echo "FAIL $1"; }

java -version > /dev/null 2>&1 && ok "java $(java -version 2>&1 | head -n1 | cut -d'"' -f2)" || bad "java"
PSQL="/c/Program Files/PostgreSQL/16/bin/pg_isready.exe"
[ -x "$PSQL" ] && "$PSQL" -h 127.0.0.1 > /dev/null 2>&1 && ok "postgresql 16 (localhost:5432)" || bad "postgresql локально недоступен"
command -v docker > /dev/null 2>&1 && ok "docker" || bad "docker не установлен (compose недоступен)"
command -v node > /dev/null 2>&1 && ok "node $(node -v)" || bad "node"
[ -f "$ROOT/backend/target/app.jar" ] && ok "backend собран (target/app.jar)" || bad "backend не собран -> scripts/package-backend.sh"
curl -s -m 2 http://127.0.0.1:8080/healthz > /dev/null 2>&1 && ok "backend запущен (:8080)" || echo ".... backend не запущен"
