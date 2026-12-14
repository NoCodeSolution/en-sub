#!/usr/bin/env bash
# Остановка стека (данные postgres в volume сохраняются)
set -euo pipefail
cd "$(dirname "$0")/.."
docker compose down
echo "OK: стек остановлен"
