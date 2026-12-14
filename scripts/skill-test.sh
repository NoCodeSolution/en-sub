#!/usr/bin/env bash
# Тесты скилла stack-architect
set -euo pipefail
cd "$(dirname "$0")/../.agents/skills/stack-architect"
OUT=$(PYTHONIOENCODING=utf-8 python -m unittest discover -s tests 2>&1 | tail -n 4)
echo "$OUT"
echo "$OUT" | grep -q "^OK" && exit 0 || exit 1
