"""Score Claude stream-json from an isolated fixture without another model call."""
import argparse
import json
from collections import Counter
from pathlib import Path
import re

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("transcript", type=Path)
parser.add_argument("refs", type=Path)
parser.add_argument("--expect", nargs="*", default=[], help="Required reference paths without .md")
args = parser.parse_args()

calls = Counter()
agent_usage = Counter()
result = {}
outputs = []
refused = False
for line in args.transcript.read_text(errors="replace").splitlines():
    refused |= "requested permissions to read from" in line
    event = json.loads(line)
    if event["type"] == "result":
        result = event
    blocks = event.get("message", {}).get("content", [])
    for block in blocks:
        if not isinstance(block, dict):
            continue
        if block.get("type") == "tool_use":
            calls[block["name"]] += 1
        elif block.get("type") == "tool_result" and not block.get("is_error"):
            content = block.get("content", "")
            if isinstance(content, list):
                content = "\n".join(item.get("text", "") for item in content if isinstance(item, dict))
            if not isinstance(content, str):
                continue
            outputs.append(re.sub(r"^\s*\d+[\t→]", "", content, flags=re.M))
    # Completed agent tool results carry aggregate usage. Do not sum streamed message deltas.
    tool = event.get("tool_use_result")
    if isinstance(tool, dict) and tool.get("agentId") and tool.get("usage"):
        for key, value in tool["usage"].items():
            if isinstance(value, int):
                agent_usage[key] += value

arrived = []
content = "\n".join(outputs)
for path in sorted(args.refs.rglob("*.md")):
    lines = [line.strip() for line in path.read_text().splitlines() if len(line.strip()) >= 40]
    if lines and all(line in content for line in lines):
        arrived.append(path.relative_to(args.refs).with_suffix("").as_posix())
missing = sorted(set(args.expect) - set(arrived))
usage = result.get("usage", {})
keys = ["input_tokens", "cache_creation_input_tokens", "cache_read_input_tokens", "output_tokens"]
print(json.dumps({
    "models": list(result.get("modelUsage", {})),
    "tokens": {key: usage.get(key) for key in keys},
    "usd": result.get("total_cost_usd"), "tools": calls,
    "subagents": result.get("subagent_stats", {}).get("spawned"),
    "reported_agent_usage": agent_usage or None,
    "references_detected": arrived, "missing": missing,
}, indent=2))
if refused:
    raise SystemExit("Invalid run. Reference read refused.")
if result.get("is_error") or not result.get("result") or missing or result.get("permission_denials"):
    raise SystemExit("Invalid run. Check the final result, permissions and required references.")
