#!/usr/bin/env bash
# Перегенерация архитектурных отчётов stack-architect по docs/architecture/ensub-constraints.json
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SKILL="$ROOT/.agents/skills/stack-architect/scripts"
C="$ROOT/docs/architecture/ensub-constraints.json"
D="$ROOT/docs/architecture"
set -x
python "$SKILL/requirements_validator.py" --input "$C" > "$D/report-1-requirements.json"
python "$SKILL/workload_calculator.py"    --input "$C" > "$D/report-2-workload.json"
python "$SKILL/infrastructure_sizer.py"   --input "$C" > "$D/report-3-sizing.json"
python "$SKILL/cost_estimator.py"         --input "$C" > "$D/report-4-costs.json"
python "$SKILL/stack_selector.py"         --input "$C" > "$D/report-5-stack.json"
python "$SKILL/generate_architecture.py"  --input "$C" --format markdown --output "$D/blueprint.md"
{ set +x; } 2>/dev/null
for f in "$D"/report-*.json; do
  echo "$(basename "$f"): $(python -c "import json;print(json.load(open(r'$f'))['status'])")"
done
