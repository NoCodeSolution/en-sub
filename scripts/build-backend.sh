#!/usr/bin/env bash
# Компиляция backend. Корпоративный MITM-CA импортирован в
# ~/.m2/ensub-truststore.jks — без него JDK не доверяет repo.maven.apache.org
set -euo pipefail
cd "$(dirname "$0")/../backend"
export MAVEN_OPTS="-Djavax.net.ssl.trustStore=$HOME/.m2/ensub-truststore.jks -Djavax.net.ssl.trustStorePassword=ensub-trust"
if ./mvnw -q -B compile > /tmp/ensub-build.log 2>&1; then
  echo "OK: backend скомпилирован"
else
  echo "FAIL: ошибка компиляции, хвост лога:" >&2
  tail -n 25 /tmp/ensub-build.log >&2
  exit 1
fi
