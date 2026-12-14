#!/usr/bin/env bash
# Полный стек через Docker Compose (требуется Docker Desktop)
set -euo pipefail
cd "$(dirname "$0")/.."
command -v docker > /dev/null 2>&1 || { echo "FAIL: docker не установлен (нужен Docker Desktop)" >&2; exit 1; }
docker compose up -d --build
sleep 5
curl -s -m 3 http://127.0.0.1/healthz && echo && echo "OK: стек поднят" || \
  { echo "FAIL: /healthz через nginx не отвечает, см. docker compose logs" >&2; exit 1; }
