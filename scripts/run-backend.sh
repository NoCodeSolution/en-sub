#!/usr/bin/env bash
# Запуск backend в фоне с проверкой /healthz. Остановка: scripts/stop-backend.sh
# Подхватывает .env из корня (DATABASE_PASSWORD и пр.)
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
JAR="$ROOT/backend/target/app.jar"
[ -f "$JAR" ] || { echo "FAIL: нет target/app.jar — сначала scripts/package-backend.sh" >&2; exit 1; }
if curl -s -m 2 http://127.0.0.1:8080/healthz > /dev/null 2>&1; then
  echo "OK: backend уже запущен"
  exit 0
fi
if [ -f "$ROOT/.env" ]; then
  set -a; . "$ROOT/.env"; set +a
fi
export DATABASE_HOST="${DATABASE_HOST:-localhost}" DATABASE_PORT="${DATABASE_PORT:-5432}"
export DATABASE_NAME="${DATABASE_NAME:-${POSTGRES_DB:-ensub}}" DATABASE_USER="${DATABASE_USER:-${POSTGRES_USER:-ensub}}"
export DATABASE_PASSWORD="${DATABASE_PASSWORD:-${POSTGRES_PASSWORD:-ensub}}"
export SUBTITLES_STORAGE_DIR="${SUBTITLES_STORAGE_DIR:-$ROOT/data/subtitles}"
TRUSTSTORE="$HOME/.m2/ensub-truststore.jks"
JAVA_SSL_OPTS=()
if [ -f "$TRUSTSTORE" ]; then
  JAVA_SSL_OPTS=("-Djavax.net.ssl.trustStore=$TRUSTSTORE" "-Djavax.net.ssl.trustStorePassword=ensub-trust")
fi
nohup java "${JAVA_SSL_OPTS[@]}" -jar "$JAR" > /tmp/ensub-app.log 2>&1 &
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
