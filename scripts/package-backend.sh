#!/usr/bin/env bash
# Сборка исполняемого JAR: backend/target/app.jar
set -euo pipefail
cd "$(dirname "$0")/../backend"
export MAVEN_OPTS="-Djavax.net.ssl.trustStore=$HOME/.m2/ensub-truststore.jks -Djavax.net.ssl.trustStorePassword=ensub-trust"
if ./mvnw -q -B package > /tmp/ensub-package.log 2>&1; then
  echo "OK: $(ls -la target/app.jar | awk '{print $5}') байт -> backend/target/app.jar"
else
  echo "FAIL: ошибка сборки, хвост лога:" >&2
  tail -n 25 /tmp/ensub-package.log >&2
  exit 1
fi
