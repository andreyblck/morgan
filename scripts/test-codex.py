"""Install Morgan in a temporary Codex home and check discovery without model calls."""
import json
import os
import re
from pathlib import Path
import subprocess
import tempfile
from contextlib import contextmanager

ROOT = Path(__file__).resolve().parents[1]


@contextmanager
def rpc(command, cwd, env):
    with subprocess.Popen(command, cwd=cwd, env=env, stdin=subprocess.PIPE,
                          stdout=subprocess.PIPE, text=True) as process:
        def call(method, params=None, request_id=None):
            payload = {"jsonrpc": "2.0", "method": method, "params": params or {}}
            if request_id is not None:
                payload["id"] = request_id
            print(json.dumps(payload), file=process.stdin, flush=True)
            if request_id is None:
                return
            for line in process.stdout:
                message = json.loads(line)
                if message.get("id") == request_id:
                    if "error" in message:
                        raise RuntimeError(message["error"])
                    return message["result"]
            raise RuntimeError(f"Unexpected EOF during {method}")

        try:
            yield call
        finally:
            process.terminate()


def main():
    subprocess.run(["node", "scripts/build-codex.mjs", "--check"], cwd=ROOT, check=True)
    with tempfile.TemporaryDirectory() as tmp:
        project = Path(tmp, "project").resolve()
        project.mkdir()
        env = {**os.environ, "CODEX_HOME": str(Path(tmp, "codex"))}
        Path(env["CODEX_HOME"]).mkdir()
        for key in list(env):
            if key.startswith("MORGAN_VAULT_") or key in ("CLAUDE_PLUGIN_DATA", "CLAUDE_PROJECT_DIR"):
                del env[key]

        def codex(*args):
            subprocess.run(["codex", *args], cwd=project, env=env, check=True, timeout=30)

        codex("plugin", "marketplace", "add", str(ROOT))
        codex("plugin", "add", "morgan@morgan")
        client = {"name": "morgan-test", "version": "1"}
        with rpc(["codex", "app-server"], project, env) as call:
            call("initialize", {"clientInfo": client}, 1)
            call("initialized")
            data = call("skills/list", {"cwds": [str(project)], "forceReload": True}, 2)["data"][0]
            assert not data["errors"], data["errors"]
            skills = {s["name"]: Path(s["path"]) for s in data["skills"]
                      if s["enabled"] and s["name"].startswith("morgan:")}
            expected = {"morgan:" + p.stem for p in (ROOT / "plugin/commands").glob("*.md")}
            assert skills.keys() == expected | {"morgan:morgan"}, skills.keys()
            base = skills["morgan:morgan"].parent
            assert (base / "camp-index.mjs").is_file()
            assert len(list((base / "references/frontend").glob("*.md"))) == 8
            for name in expected:
                assert (skills[name].parent / "../morgan/SKILL.md").samefile(base / "SKILL.md")
            for document in base.parent.rglob("*.md"):
                body = document.read_text()
                for path in re.findall(r"(?:references|templates)/[a-z-]+\.md", body):
                    assert (base / path).is_file(), (document, path)
                for name in re.findall(r"\$(morgan:[a-z-]+)", body):
                    assert name in skills, (document, name)
            for source in (ROOT / "plugin/agents").glob("*.md"):
                assert (base / "roles" / source.name).is_file()
            print(f"{len(skills)} enabled skills and all role briefs installed")

        entry = ROOT / "plugin/vault/server.mjs"
        codex("mcp", "add", "morgan-vault", "--", "node", str(entry))
        with rpc(["node", str(entry)], project, env) as call:
            call("initialize", {"clientInfo": client, "capabilities": {}, "protocolVersion": "2025-06-18"}, 1)
            call("notifications/initialized")
            result = call("tools/call", {"name": "status", "arguments": {}}, 2)
            assert not result.get("isError"), result
            assert json.loads(result["content"][0]["text"])["configured"] is False, result
            print("Vault status OK without a team repository")


if __name__ == "__main__":
    main()
