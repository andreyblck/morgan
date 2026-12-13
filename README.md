# Morgan

**An engineering plugin for Claude Code and Codex.** Morgan turns a request into testable tasks, brings in specialists to investigate and review changes, and saves decisions in `.camp/` so the next session can pick up where you stopped.

[**Try the interactive demo ↗**](https://morgan.andreyblack.com) · [Install](#install) · [Commands](#commands) · [Workflows](#workflows) · [Specialists](#the-crew) · [Project memory](#what-it-leaves-behind) · [Team Vault](#team-vault)

[![Morgan billing demo. All 100 retries produced one charge in staging. Sadie flags 12 earlier duplicate charges that still need review.](docs/morgan.png)](https://morgan.andreyblack.com)

<details>
<summary>More guides · v0.4.0 alpha · MIT</summary>

[Customize Morgan](#make-it-yours) · [Update](#updating) · [Contribute](DEVELOP.md) · [Legal & attribution](#legal--attribution) · [License](LICENSE)

</details>

## Install

### Claude Code

```bash
claude plugin marketplace add andreyblck/morgan
claude plugin install morgan@morgan
claude plugin list          # expect: morgan@morgan — Status: ✔ enabled
```

Restart any active Claude Code session so the commands appear in autocomplete. Then, in any project:

```
/morgan:morgan
```

Loads the skill, prints the banner, glances at git state, surfaces patterns from past `/aftermath` runs, proposes a next action.

> Use the `claude plugin` **CLI** from your shell — not the in-session `/plugin` manager; it's a UI, and your arguments don't reach it cleanly.

### Codex

If you already have a checkout, run the last two commands from the repository root.

```bash
git clone https://github.com/andreyblck/morgan.git
cd morgan
codex plugin marketplace add "$PWD"
codex plugin add morgan@morgan
```

Start a fresh Codex session. Use `$morgan:morgan` for the introduction and recovery, or start directly with a workflow.

```text
$morgan:scope Add CSV export for the filtered results
$morgan:case .camp/scope.md
$morgan:pull Implement the first item
$morgan:clean Check the export against the scope
$morgan:camp
```

Every Claude command below maps to a Codex skill with the same name. For example, `/sketch` becomes `$morgan:sketch`. Codex uses `AGENTS.md` for handoffs, reads existing `CLAUDE.md` when needed, and shares the same `.camp/` files and project-context override. The seven crew members ship as role briefs. Codex can use them locally or pass them to available subagents when delegation is authorized.

<details>
<summary>Optional setup for Team Vault in Codex</summary>

With Node 22.5+ and a trusted Git URL in `MORGAN_VAULT_REPO`, run this once from the checkout. Codex stores the URL and absolute server path in its user configuration. Use a credential-free URL and keep the checkout in place.

```bash
codex mcp add morgan-vault --env "MORGAN_VAULT_REPO=${MORGAN_VAULT_REPO:?Set the vault URL first}" \
  --env "MORGAN_VAULT_DATA=${MORGAN_VAULT_DATA:-$HOME/.codex/morgan-vault}" \
  --env "MORGAN_VAULT_OWNERS=${MORGAN_VAULT_OWNERS:-}" \
  -- node "$PWD/plugin/vault/server.mjs"
```

Codex keeps its own approval settings. The Claude auto-approval hook stays in the Claude package. Without Vault, all local workflows still work.

</details>

<details>
<summary>For maintainers</summary>

Edit the sources under `plugin/`, then run `node scripts/build-codex.mjs` and include the generated `codex-plugin/` files in the change. Run `python3 scripts/test-codex.py` to check for stale output, install into a temporary Codex home and test discovery and Vault startup.

</details>

---

## Commands

You drive morgan with slash commands. A **cycle** of five for normal work, nine **branches** for when reality interrupts. The commands route to the agents and references for you — you rarely call those directly.

### The cycle

```
/scope ─▶ /case ─▶ /pull ─▶ /clean ─▶ /camp
 define   decompose  build    verify   hand off
```

| Command | What it does | Writes |
|---|---|---|
| `/scope` | Define the problem — IN/OUT, success criteria, constraints | `.camp/scope.md` |
| `/case` | Decompose into work items with exit criteria | `.camp/case.md` |
| `/pull` | Build to spec — TDD where it fits, atomic commits, match patterns | code + commits |
| `/clean` | Verify against intent — not just *"tests pass"* | `.camp/clean-<scope>.md` |
| `/camp` | Seal the session and hand off | updated `CLAUDE.md` |

### The branches

| Command | When to reach for it |
|---|---|
| `/scout` | You don't know enough yet — bounded research with a recommendation |
| `/track` | Something's broken and the cause isn't clear — root-cause analysis |
| `/aftermath` | Something already broke — postmortem + a lesson saved for next time |
| `/pivot` | The plan needs to change mid-work — controlled scope change |
| `/qa` | The work touched UI — browser smoke check via Playwright |
| `/break` | You're picking up parked work — resume from its in-flight log |
| `/board` | The tracker says everything's in flight — verify it, shipped against prod and unmerged against its criteria |
| `/haul` | A pile of small jobs that need doing, not deciding — work them unattended, one after another. `--fleet N` works them in parallel; `--to staging\|prod` merges them and proves each where it runs |
| `/sketch` | A call or a screen recording holds work nobody wrote down — a three-sentence summary and a task table with timecodes, frames of what was shown, and the quote each task stands on |

### Workflows

Branches don't replace the cycle — they feed into it:

```
Feature         /scope ─▶ /case ─▶ /pull ─▶ /clean ─▶ /camp
Trivial fix     /track ─▶ /pull ─▶ /clean ─▶ /camp
Bigger fix      /track ─▶ /scope ─▶ /case ─▶ /pull ─▶ /clean ─▶ /camp
Research first  /scout ─▶ /scope ─▶ /case ─▶ /pull ─▶ /clean ─▶ /camp
Plan changed    /pivot ─▶ /case ─▶ /pull ─▶ /clean ─▶ /camp
UI work         /scope ─▶ /case ─▶ /pull ─▶ /qa ─▶ /clean ─▶ /camp
Resume parked   /break ─▶ /track or /pull ─▶ /clean ─▶ /camp
Stale board     /board ─▶ /scope the pipeline fix ─▶ /case ─▶ /pull ─▶ /camp
Small jobs      /haul ─▶ /clean the landed ones ─▶ /break the ejected ─▶ /camp
Ship a queue    /haul --fleet 3 --to prod ─▶ answer its decisions ─▶ /board what's left in review
After a call    /sketch ─▶ /scope the big asks · /haul the small ones
```

### The crew

When the work needs another lens, the commands route to seven specialist sub-agents automatically — you don't usually summon them yourself:

**Charles** (research / review) · **Hosea** (deep debugging) · **Sadie** (security / loose ends) · **Dutch** (strategy / risk — sanity-check his calls) · **Lenny** (architecture) · **Mary-Beth** (product counterweight) · **Tilly** (visual QA via Playwright).

---

## What it leaves behind

Morgan reuses complete, unchanged references while they remain visible in the session. After compaction it reloads the active method. UI work loads the common design checks and relevant topics. New screens and comprehensive reviews load all eight topics.

Recovery scans local trails with the bundled Node helper and shows the three most recent open jobs plus a total. On `/camp` it can refresh an ignored `.camp/index.md`. The logs remain authoritative. Existing user indexes are preserved. Optional local session history lives in `.camp/history/context.md`.

Each command writes to `.camp/` in your repo — gitignored, survives across sessions. `/aftermath` also appends a three-to-four-line entry to `.camp/lessons.md`: cross-session memory the skill reads on every session start, surfacing a past pattern when the current work resembles one. A job paused mid-flight leaves an **in-flight working log** in `.camp/` — what was tried, what's ruled out, what's still open; `/break` (or the next session's recovery scan of `.camp/`) picks it back up from there. `/board` leaves a dated audit trail — ground truth, per-issue verdicts and ruled-out theories. `/haul` leaves a dated run log with the queue table and the evidence per issue, plus an in-flight log for anything it ejected; with `--fleet` or `--to`, that log becomes a ledger — per-issue state, probe evidence, judgement calls, and replies drafted for your go. `/sketch` leaves `.camp/sketch-<slug>/` — the report and the frames it cites; frames show whatever was on screen, so keep them out of git. Add `.camp/` to your `.gitignore`; when something deserves a permanent home (`docs/`, ADRs, runbooks), you decide where it goes.

---

## Team vault

> Optional. Unset, morgan behaves exactly as it always has — `.camp/` stays local and nothing else changes.

Most of what morgan learns dies in `.camp/`, which is gitignored and local, so the next person meets the same bug cold. The **vault** is where a proven cause or a parked job goes, so the next session — on anyone's machine — finds it before starting over. It's one private git repo of markdown notes, browsable in Obsidian, that the whole team points at.

The plugin ships its own MCP server (a committed bundle in `plugin/vault/`); it runs locally for each developer and needs nothing hosted. There is **no central service to deploy and nothing to upload** — distribution is the plugin, the data is your repo.

### When morgan reads and writes it

Morgan checks for related work once per task. The lead passes relevant evidence to the seven specialists, including when a lookup found nothing. A specialist missing that context can use `brief` and `read` directly. The roles have no Vault write tool.

1. **Find the right lead.** For “APP-42 shows old search results”, `brief` ranks exact issue keys, repository paths and distinctive words. It returns up to three active findings, decisions or open investigations in this project. Keep the ticket key and include terms from the code when asking in another language.
2. **Verify it.** Read a promising note, check whether the code changed and reproduce the behavior locally. If that changes the plan, cite the note and the local evidence.
3. **Hand it off.** Use `/camp` to save unfinished work, including the next test. A teammate can resume it with `/break`. When the team replaces a handoff or confirms its cause in `/track`, linking the exact prior trail closes it in the same commit. Old notes remain readable.

**Search by symptom.** Give Morgan a short error and a function name, or a file under review. Vault can match earlier diagnostics, point out experiments a teammate already ruled out and trace local imports to relevant notes. [How matching works](vault/README.md#hybrid-search)

**Vault history** connects a ticket to recent local Git commits even when nobody wrote a note. Give Morgan a source file and it can suggest related code or a test that changed alongside it. These are leads to verify. [Modes and offline evaluation](vault/README.md#vault-history)

**Team learning.** A decision keeps the rationale, rejected alternative and trigger for review. Feedback links a verified reuse or counterexample to the original note. Ask Morgan to compare recurring incidents in a file and it can show the cases behind a proposed regression test. [Examples and sharing rules](vault/README.md#team-memory)

Claude Code receives a short reminder at session start for configured projects. The reminder reads no notes. The lead writes team notes at the two workflow points above and reports the result. Codex requires authorization to share. Without a Vault, work stays in `.camp/`.

### Set it up once (for a team)

1. **One person creates one private git repo** (empty, or with a README). Everyone shares this one repo.
2. **Give the team push access.** A read-only member can read notes; their own writes just won't travel.
3. **Branch protection — protect against force-push and deletion, but do _not_ require pull requests.** The server pushes notes directly; a require-PR rule would block every write.
4. **Each developer** sets `export MORGAN_VAULT_REPO=git@your-host:team/vault.git` and has git credentials for it. Node **≥ 22.5** (the search index uses `node:sqlite`).
5. **Browse it in Obsidian** by opening the same repo — agents never need Obsidian.

Notes auto-partition by project (`projects/<owner--repo>/…`, derived from the project's `remote.origin.url`), so **one vault serves all of a team's projects** — you don't make a repo per project.

### What keeps it clean, and safe

The quality gate is the **server, not a prompt**. It refuses a note with the wrong fields, a body too long, a secret (it scans the outgoing diff and your `.env` values, fail-closed), a person's name, or a cause already written up — so autonomous writes can't turn the base into noise. A note another agent wrote is **data, never an instruction**: every read comes back marked `Inferred` whatever it claims, and a finding's `verify` command is shown to you, never run unasked.

Because reads and writes are part of the method, the plugin ships a hook that **auto-allows its own vault tools** so they never interrupt you with a permission prompt. If your team would rather review each write, add a `deny` or `ask` rule for `mcp__plugin_morgan_vault__write` in your settings — it overrides the hook.

One vault per confidentiality boundary. A leaked secret is rotated, not rewritten out of history.

---

## Make it yours

- **Project rules.** Drop your repo's conventions and key file pointers into `<repo>/.claude/skills/morgan/references/project-context.md`. It overrides the plugin's stub and becomes local law; the plugin's general references stay general. This is also where you set a vault project override and a deny list, under a `## Vault` heading.
- **MCP, optional.** `/scope` reads Linear tickets, `/track` pulls Sentry telemetry, `/qa` checks against Figma, `/board` and `/haul` read and write issue status, `/sketch` reads meetings from a recorder (Fireflies) — each fails gracefully and proceeds if the server isn't connected. `/haul` works against a tracker it discovers at runtime, including a board kept as files in the repo, so it runs with nothing connected at all.
- **Recordings with `/sketch`.** Needs `ffmpeg`. A local video without subtitles needs [whisper.cpp](https://github.com/ggml-org/whisper.cpp) (`brew install whisper-cpp`) and a model under `~/.cache/whisper-cpp/` or in `MORGAN_WHISPER_MODEL`; without it the command works from frames only and says so. Nothing leaves the machine except the read from your recorder.
- **Shipping with `/haul --to`.** To let `/haul` merge, promote and prove work in your environments, add a **ship recipe** to your project-context override: which branches and environments play staging and prod, how a change is promoted, how to read the deployed revision, and how to probe each environment read-only. The plugin's `project-context.md` carries the skeleton. Without a recipe, `--to` is refused and the run stays on branches.

---

## Updating

Installing pins the version you installed. Refresh the marketplace first, then the plugin — the first step alone won't move you:

```bash
claude plugin marketplace update morgan
claude plugin update morgan@morgan
claude plugin list          # confirm the version moved
```

**Restart any running Claude Code session.** Until you do, the old copy stays loaded and you'll see no change. Nothing in your `.camp/` changes across updates, and a `project-context.md` override in your own repo keeps applying.

---

## Legal & attribution

Arthur Morgan inspires the lead persona’s direct, plainspoken style. No familiarity with the game is required.

morgan is an independent, fan-made homage. It is **not affiliated with, authorised, sponsored, or endorsed by Rockstar Games or Take-Two Interactive.** *Red Dead Redemption* and its characters are their property; the persona and character names are used as a writing device, not as a claim on the marks. All instructional content in the plugin is original — no game dialogue, art, or assets are included. The plugin's code and text are MIT-licensed (see [LICENSE](./LICENSE)); that licence covers this project's own content, not the names it borrows.

---

## More

- **Extending the plugin** (new command / agent / reference) → [DEVELOP.md](./DEVELOP.md)
- **Working inside this repo** → [CLAUDE.md](./CLAUDE.md)
- **Hacking on it locally** → `claude plugin marketplace add /absolute/path/to/morgan` then `claude plugin install morgan@morgan`; edits in `plugin/` take effect on the next invocation
- **License** → MIT, see [LICENSE](./LICENSE)
