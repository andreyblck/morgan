"""Count Codex instruction text with tiktoken. Excludes project state, tools and replies."""
import argparse
import re
import subprocess
from pathlib import Path

import tiktoken

ROOT = Path(__file__).resolve().parents[1]
SKILLS = Path("codex-plugin/skills")
encoding = tiktoken.get_encoding("o200k_base")


def measure(revision):
    def read(path):
        if revision:
            return subprocess.check_output(
                ["git", "show", f"{revision}:{SKILLS / path}"], cwd=ROOT, text=True
            )
        return (ROOT / SKILLS / path).read_text()

    def count(body):
        return len(encoding.encode_ordinary(body))

    base = count(read("morgan/SKILL.md"))
    sizes = {"base": base}
    guide = read("morgan/references/frontend-design.md")
    topics = {key: count(read(f"morgan/references/frontend/{key}.md"))
              for key in re.findall(r"`frontend/([a-z-]+)\.md`", guide)}
    for file in sorted((ROOT / SKILLS).glob("*/SKILL.md")):
        name = file.parent.name
        if name == "morgan":
            continue
        body = read(file.relative_to(ROOT / SKILLS))
        load = body.split("## Load skill\n", 1)[1].split("\n---", 1)[0]
        total = base + count(body)
        optional = {}
        # Each numbered instruction is either unconditional or starts with "If".
        for step in re.split(r"^\d+\. ", load, flags=re.M):
            for ref in re.findall(r"references/([a-z-]+)\.md", step):
                tokens = count(read(f"morgan/references/{ref}.md"))
                if step.startswith("If "):
                    optional[ref] = tokens
                else:
                    total += tokens
        if "references/frontend-design.md" in load:
            ui = total + optional.pop("frontend-design", 0)
            for label, keys in [("color", ["color"]), ("table", ["responsive", "layout", "hardening"]),
                                ("full", topics)]:
                sizes[f"{name} UI {label}"] = ui + sum(topics[k] for k in keys) if topics else ui
            if name == "qa":
                continue
        sizes[name] = total
        for ref, tokens in optional.items():
            sizes[f"{name} + {ref}"] = total + tokens
    return sizes


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--compare", help="Git revision with the same Codex workflows")
    args = parser.parse_args()
    old = measure(args.compare) if args.compare else None
    print("o200k_base               current" + ("   prior    change" if old else ""))
    for name, size in measure(None).items():
        delta = f" {old[name]:7} {size / old[name] - 1:+9.1%}" if old else ""
        print(f"{name:26}{size:6}{delta}")
