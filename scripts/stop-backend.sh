#!/usr/bin/env bash
# Остановка backend, запущенного scripts/run-backend.sh
set -euo pipefail
if [ -f /tmp/ensub-app.pid ]; then
  PID=$(cat /tmp/ensub-app.pid)
  taskkill //PID "$PID" //F > /dev/null 2>&1 || kill "$PID" 2>/dev/null || true
  rm -f /tmp/ensub-app.pid
  echo "OK: backend остановлен"
else
  echo "OK: pid-файл не найден (backend не запущен через run-backend.sh)"
fi
