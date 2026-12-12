#!/usr/bin/env bash
# Two paid, sequential Claude calls. Isolated read-only fixtures, no MCP or agent tools.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
out=$(mktemp -d)
echo "Transcripts in $out"
git archive v0.3.1 plugin | tar -xf - -C "$out"
prompt='/morgan:scope Нужно исправить адаптивность таблицы счетов при 320px. Нужно решить, какие столбцы можно скрывать. До моего согласования только задай вопросы, без правок и делегирования.'
for arm in baseline candidate; do
  plugin="$PWD/plugin"
  expected=(scoping foundations frontend-design)
  if [[ "$arm" == baseline ]]; then
    plugin="$out/plugin"
  else
    expected+=(frontend/layout frontend/responsive frontend/hardening)
  fi
  fixture="$out/$arm"
  mkdir "$fixture"
  echo 'Invoice page. Existing static HTML table. No horizontal scrolling possible at 320px. Ask the user before choosing hidden columns.' > "$fixture/CLAUDE.md"
  echo "$arm"
  (cd "$fixture" && timeout 150 claude -p "$prompt" --plugin-dir "$plugin" --add-dir "$plugin" \
    --strict-mcp-config --tools Read,Glob,Grep,Skill --allowedTools Read Glob Grep Skill \
    --max-budget-usd 2 --output-format stream-json --verbose --no-session-persistence </dev/null) \
    > "$out/$arm.jsonl"
  python3 scripts/score-context.py "$out/$arm.jsonl" "$plugin/skills/morgan/references" --expect "${expected[@]}"
  tail -1 "$out/$arm.jsonl" | python3 -c 'import sys,json; print(json.load(sys.stdin)["result"])'
done
diff -ru "$out/baseline" "$out/candidate"
