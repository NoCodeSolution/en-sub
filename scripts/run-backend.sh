#!/usr/bin/env bash
# Запуск backend в фоне с проверкой /healthz. Остановка: scripts/stop-backend.sh
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
JAR="$ROOT/backend/target/app.jar"
[ -f "$JAR" ] || { echo "FAIL: нет target/app.jar — сначала scripts/package-backend.sh" >&2; exit 1; }
if curl -s -m 2 http://127.0.0.1:8080/healthz > /dev/null 2>&1; then
  echo "OK: backend уже запущен"
  exit 0
fi
nohup java -jar "$JAR" > /tmp/ensub-app.log 2>&1 &
echo $! > /tmp/ensub-app.pid
for i in $(seq 1 30); do
  sleep 1
  if curl -s -m 2 http://127.0.0.1:8080/healthz > /dev/null 2>&1; then
    echo "OK: backend запущен (pid $(cat /tmp/ensub-app.pid)), /healthz отвечает"
    exit 0
  fi
done
echo "FAIL: backend не поднялся за 30с, хвост лога:" >&2
tail -n 20 /tmp/ensub-app.log >&2
exit 1
