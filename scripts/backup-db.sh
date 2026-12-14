#!/usr/bin/env bash
# Бэкап локальной БД ensub в backups/ensub-YYYYMMDD-HHMMSS.dump
# PGPASSWORD=ensub ./scripts/backup-db.sh
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
mkdir -p "$ROOT/backups"
PG_DUMP="/c/Program Files/PostgreSQL/16/bin/pg_dump.exe"
[ -x "$PG_DUMP" ] || PG_DUMP="pg_dump"
OUT="$ROOT/backups/ensub-$(date +%Y%m%d-%H%M%S).dump"
"${PGPASSWORD:-ensub}" > /dev/null
PGPASSWORD="${PGPASSWORD:-ensub}" "$PG_DUMP" -U ensub -h 127.0.0.1 -Fc ensub > "$OUT"
echo "OK: бэкап -> $OUT ($(du -h "$OUT" | cut -f1))"
