"""Offline checks against the pre-optimization release. Requires the v0.3.1 tag."""
from pathlib import Path
import re
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / "plugin/skills/morgan"


def original(path):
    return subprocess.check_output(["git", "show", "v0.3.1:" + str(path.relative_to(ROOT))],
                                   cwd=ROOT, text=True)


def persona(body):
    return body.split("## You ARE Arthur\n", 1)[1].split("\n---", 1)[0]


for package in ("plugin", "codex-plugin"):
    path = ROOT / package / "skills/morgan/SKILL.md"
    assert persona(path.read_text()) == persona(original(path))
    assert path.stat().st_size < len(original(path).encode())

for path in [BASE / "templates/intro.md", *sorted((ROOT / "plugin/agents").glob("*.md"))]:
    assert path.read_text() == original(path), path

guide = BASE / "references/frontend-design.md"
topics = re.findall(r"`(frontend/[a-z-]+.md)`", guide.read_text())
assert len(set(topics)) == 8
restored = guide.read_text().split("## Required reading by task")[0]
restored += "".join((guide.parent / topic).read_text() + "\n" for topic in topics)
restored += "## Second-order effects" + guide.read_text().split("## Second-order effects")[1]
assert restored == original(guide), "Lost content in UI split"

for path in (ROOT / "plugin/commands").glob("*.md"):
    def load(body):
        return body.split("## Load skill", 1)[1].split("\n---", 1)[0]

    def refs(body):
        return re.findall(r"references/[a-z-]+\.md", load(body))

    assert refs(original(path)) == refs(path.read_text()), path
    if refs(original(path)):
        assert "After compaction" in load(path.read_text()), path

with tempfile.TemporaryDirectory() as tmp:
    root = Path(tmp)
    subprocess.run(["git", "init", "-q"], cwd=root, check=True)
    camp = root / ".camp"
    camp.mkdir()
    index = camp / "index.md"

    def run(*flags, success=True):
        proc = subprocess.run(["node", str(BASE / "camp-index.mjs"), *flags], cwd=root,
                              capture_output=True, text=True)
        assert (proc.returncode == 0) == success, proc.stderr
        return proc.stdout

    assert run() == "0 open trails\n"
    run("--write", success=False)
    assert not index.exists()
    (root / ".gitignore").write_text(".camp/\n")
    for i in range(5):
        (camp / f"track-{i}.md").write_text(
            "## Goal\nFix\n## Ruled out\n- A\n## Open / untried\n- B\n- C\n## Next\nD")
    (camp / "trail-closed.md").write_text("## Open / untried\n\n## Next\nDone")
    assert len(run("--write").splitlines()) == 4
    assert run("--all").count("1 ruled out, 2 open") == 5
    assert "closed" not in index.read_text()
    (camp / "track-1.md").unlink()
    assert run("--write").startswith("4 open")
    assert "track-1.md" not in index.read_text()
    index.write_text("user data")
    run("--write", success=False)
    assert index.read_text() == "user data"
print("Persona, intro, crew, UI content, load dependencies and recovery passed")
