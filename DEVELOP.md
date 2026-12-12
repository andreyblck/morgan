# DEVELOP.md — extending the morgan plugin

How the plugin is built, how to add a command or agent or reference, how to test changes locally.

For high-level repo orientation, read [CLAUDE.md](./CLAUDE.md). For user-facing install and usage, read [README.md](./README.md).

---

## How Claude Code loads this plugin

When a user runs `claude /plugin install morgan@morgan`, Claude Code:

1. Reads the **marketplace manifest** at `.claude-plugin/marketplace.json` to find the plugin entry and its `source` directory (here: `./plugin`).
2. Reads the **plugin manifest** at `plugin/.claude-plugin/plugin.json` for plugin metadata.
3. Registers everything under `plugin/commands/`, `plugin/agents/`, and `plugin/skills/` so Claude Code knows about them.

When the user types `/<command-name>`, Claude Code resolves `plugin/commands/<command-name>.md`. The frontmatter sets the command's metadata; the body is the prompt that runs.

When a command says "Load the `morgan` skill," Claude Code loads `plugin/skills/morgan/SKILL.md`. The references a command needs are named in its own Load line, not in the skill — 0.1.17 measured that an instruction in `SKILL.md` and one in the command file compete, and the skill's won every time, so the command's own method never arrived. The Load line's shape is load-bearing: numbered steps, full paths, a reason the process can't run without them, and a strict reuse condition. Only a complete, visible, unchanged copy from the same installation qualifies. After compaction, reload.

When a command or skill says to delegate to "Charles" or another agent, Claude Code uses `plugin/agents/<name>.md` to spin up a sub-agent with that persona, those tools, and that body as system prompt.

That's the whole machinery for the plugin's own behaviour: three file types, one manifest pair. One thing lives outside it — the **vault** MCP server under `vault/`, a TypeScript package the plugin ships as a built bundle. See *Shipping the vault server* below; nothing else in the plugin is anything but markdown.

---

## Anatomy of a command file

```markdown
---
name: <command-name>
description: <one-line description shown in autocomplete>
argument-hint: "<placeholder for $ARGUMENTS>"
---

# /<command-name>

<One-line tagline or intent statement.>

---

## Intent

<Paragraph on what this command is for.>

---

## Load skill

Before you do anything else, in this order:

1. Load the `morgan` skill.
2. Read `references/<topic>.md`. The process requires each applicable file in full. Reuse only the identical file from this installation if still fully visible and known unchanged in this session. After compaction, partial reads, changes or doubt, read it again. A summary or another command's method never counts.

Don't start the work until it's read.

---

## Start

$ARGUMENTS

If no <input> was specified, STOP and ask: "<question>"

---

## The process

<Numbered or sectioned steps. Be procedural. Tell the agent what to do, not what to think about.>

---

## Output

<What the command produces.>

---

## Persist

<Where output is saved, by default `.camp/<artefact>.md`.>

---

## Anti-patterns

<Bullets — common mistakes to avoid.>
```

**Conventions:**

- `name` is the slash-command name. Lowercase, no slash, no spaces.
- `description` shows up in `/help` and autocomplete. One sentence.
- `argument-hint` documents what `$ARGUMENTS` represents.
- The body is markdown. The first H1 is `# /<name>` (with leading slash). Section headings use `##`.
- `$ARGUMENTS` is substituted at runtime with whatever the user typed after the slash command.
- Use backticks around other slash commands when referenced (e.g., `` `/case` ``).

---

## Anatomy of an agent file

```markdown
---
name: <Agent>
description: "<One-line use-case description.>"
tools: <comma-separated tool list>
model: sonnet
---

You're <Agent>. You work with Arthur.

<Two paragraphs of persona — who they are, what they do, why Arthur calls on them.>

---

## Rules

- <Bullet rule>
- ...

---

## How to <verb>

<Methodology — numbered steps, one per phase or category.>

---

## Output structure

<Specific format Arthur expects back. Findings, classifications, evidence, gaps.>
```

**Conventions:**

- `name` is the agent's display name. Capitalized.
- `description` is the trigger doc — when should Arthur reach for this agent?
- `tools` is a comma-separated list of Claude Code tools. Keep minimal — only what the agent actually needs.
- `model` defaults to `sonnet`. Use `opus` only when the agent's lens benefits from deeper reasoning *and* the work is uncommon enough to justify cost.
- Body is system prompt. Speak in second person to the agent ("You're Charles...").

**Tool list reference:**

| Tool | Use |
|---|---|
| `Read` | Read files |
| `Glob` | File pattern matching |
| `Grep` | Content search |
| `Bash` | Shell commands |
| `WebSearch` | Web search |
| `WebFetch` | Fetch web URLs |
| `mcp__playwright__browser_*` | Playwright browser automation (Tilly only) |

---

## Anatomy of a reference file

```markdown
# <Topic>

<One-line summary, naming what loads it: "Loaded by `/<command>`.">

---

## <Section>

<Content — direct, imperative, organized by sub-section.>

---

## Anti-patterns

<Bullets.>
```

**Conventions:**

- Filename is the lowercase topic with hyphens: `frontend-design.md`, not `FrontendDesign.md`.
- First H1 matches the topic in title case.
- The first line under H1 says when this reference is loaded.
- Content is concrete. Examples are real. Bad/good tables for guidance with ambiguity.
- End with anti-patterns.

---

## Adding a new command

1. **Pick a name.** Verb-first, lowercase. Run the collision check (see CLAUDE.md). Don't shadow Claude Code built-ins.
2. **Decide the workflow.** What's the input? What does the command produce? Where is output persisted? Which references should it load?
3. **Write `plugin/commands/<name>.md`.** Use the anatomy above as the template.
4. **Update `plugin/skills/morgan/SKILL.md`** — **two tables, not one.** Add a row to the Commands (or Branches) table *and* a row to `Sequence the cycle` saying where the command hands off. Miss the second and the agent finishes the command without knowing what follows. Don't add the command's reference to the References table there — that table is only for references answering to no single command.
5. **Update `plugin/skills/morgan/templates/intro.md`** — the branches list, and the counts-and-version line at the top. That line is invisible to every check in this repo: it sat two releases stale before anyone noticed, because nothing compares it to the manifests.
6. **Run `./scripts/check-load-lines.sh`** and lower its baseline if the new command's references are cited in its body.
7. **Update `README.md`** — `commands-N` badge, the two "N branches" counts in prose, the branches table, the ASCII workflow diagram, the `.camp/` artefact paragraph if the command leaves one, and the MCP bullet if it talks to a tracker. Six or seven separate edits; "update the README" has been one vague clause covering all of them, which is how they get missed.
8. **Smoke test:** in a sandbox dir, install the local marketplace, run the new command, verify it produces what you expected — and grep the transcript to confirm the Load line actually fired. `scripts/harness.sh` does this headlessly against a fixture and tells you whether the references were read or refused.
9. **Bump version** in both manifests.

---

## Adding a new agent

1. **Pick a name.** A first name (Charles, Sadie, Hosea, etc.) — keeps the crew identifiable.
2. **Decide the lens.** Don't duplicate an existing agent's role. The crew is small for a reason.
3. **Decide the tools.** Minimal set. Don't grant Bash to an agent that doesn't need to run scripts.
4. **Write `plugin/agents/<name>.md`.** Use the anatomy above. Include rules, methodology, output structure.
5. **Update `SKILL.md`:** add to the agent table; mention them in the relevant brief sections.
6. **Update `README.md`** agent table.
7. **Smoke test:** call the agent from a relevant command and verify the output structure.
8. **Bump version.**

---

## Adding or refining a reference

1. **Pick a topic.** Discipline-shaped (planning, debugging, etc.) or domain-shaped (frontend-design, project-context).
2. **Decide which command loads it.** There is no always-loaded tier — it was removed in 0.1.17 because it crowded out the reference the running command actually needed. A reference earns its place in one command's Load line, or it's reachable on demand via `SKILL.md`'s table. Naming it in a Load line means every cold invocation pays for it when applicable.
3. **Write `plugin/skills/morgan/references/<topic>.md`** using the anatomy above.
4. **Update `SKILL.md`** only if the reference answers to no single command — those are the ones listed in its References table. A reference that several commands load *conditionally* (`vault`: `/track`, `/camp`, `/break`, each only when the server's tools are present, plus recovery) belongs there too — it answers to no single command's Load line, and the table is where a reader finds the condition stated once.
5. **Update commands** that should now load this reference.
6. **Smoke test:** invoke a command that should load it, verify it loads.

---

## Project-context override

Reference `project-context.md` is the swap point. The plugin ships an empty stub. Consuming repos override at:

```
<consumer-repo>/.claude/skills/morgan/references/project-context.md
```

Project-level files override plugin-level. This lets each repo carry its own conventions without forking the plugin.

If you ever change `project-context.md` in the plugin, keep it minimal — it's a stub describing the override mechanism, not actual content.

---

## Versioning

Semver. The version lives in two places — keep them in sync:

- `.claude-plugin/marketplace.json` → `plugins[0].version`
- `plugin/.claude-plugin/plugin.json` → `version`

| Change | Bump |
|---|---|
| Adding a command, agent, or reference | minor (`0.X.0`) |
| Refining content of existing files | patch (`0.X.Y`) |
| Removing or renaming a command, breaking change | major (`X.0.0`) |
| Tweaking install instructions or metadata | patch |

For pre-1.0 releases (`0.X.Y`), treat any breaking change as a minor bump and any addition as a patch — there's no API contract yet.

---

## Measure Codex instruction size

After rebuilding with `node scripts/build-codex.mjs`, run `python3 scripts/count-context.py --compare HEAD` with `tiktoken` installed. Omit `--compare HEAD` for current counts only.

The estimate counts the base skill, command and mandatory references once per invocation. Each numbered Load step beginning with `If ` contributes a separate optional reference scenario. The comparison assumes both revisions have the same commands and scenarios. Project files, recovery data, tool traffic, replies and cache effects are outside this estimate. Use the harness for behavioral checks.

Run `python3 scripts/test-context.py` with the v0.3.1 tag available to compare the persona, introduction, roles, complete UI guide and required references. It also exercises trail recovery in a disposable project.

`scripts/compare-context.sh` makes two paid Claude calls in sequence (budget setting USD 2 per arm) against identical responsive table fixtures. Check that both runs use the same model, give the original introduction, ask which columns may be hidden and wait for approval without editing. Reject runs with missing references. Compare cache writes, reads, outputs, tool calls and reported price separately. A single pair cannot establish typical savings. To rescore existing stream-json logs use `python3 scripts/score-context.py LOG REFERENCES_DIR --expect scoping foundations frontend-design`. Agent usage is reported only when provided by completed tool results.

### Responsive table sample

One paired Claude Opus 5.5 run on the fixture above produced the following CLI usage. Both answers asked for column choices and approval. Neither changed project files. The candidate read the common guide plus layout, responsive design and hardening in the same turn.

| Version | Input outside cache | Cache writes | Cache reads | Output | Tool calls | Reported USD |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 0.3.1 | 6 | 45,757 | 44,901 | 3,612 | 6 | 0.4473 |
| 0.4.0 | 6 | 35,689 | 41,846 | 3,873 | 9 | 0.3714 |

An earlier variant loaded topics in a follow-up turn and read 77,049 cached tokens. Check the number of model turns as well as document size when changing the load order. These results cover one clarification task with delegation disabled.

## Style & quality

- Markdown formatting: prettier (`.prettierrc` in repo root).
- Markdown linting: markdownlint (`.markdownlint.json`).
- Run before push: `prettier --write '**/*.md'` and `markdownlint '**/*.md' --ignore node_modules`.
- Resolve every command reference before push — a rename leaves live pointers behind, and a dead one only shows up when a user follows it. From the repo root:

  ```bash
  grep -rhoE '`/[a-z][a-z-]+`' plugin --include='*.md' | tr -d '`/' | sort -u \
    | while read c; do [ "$c" = morgan ] || [ -f "plugin/commands/$c.md" ] || echo "DANGLING: /$c"; done
  ```

  `/morgan` is the skill, not a command — hence the exclusion. Check the root docs by eye; they name Claude Code built-ins the plugin doesn't own.
- Keep load lines tied to demonstrated use — run `./scripts/check-load-lines.sh` before push. That check resolves reference pointers the same way the one above resolves command pointers, and adds a ratchet.

  A reference named in a `## Load skill` line requires its full text on every invocation where applicable. Load lines only ever grow, because nothing stops a reference being added "for completeness" to a command that never acts on it — that's how `/pivot` came to load four references and name one. The rule: **a reference belongs in a load line only if the command body names the decision it governs.**

  That rule can't be checked mechanically, so the script checks a weaker proxy — does the body cite the reference *as* a reference, in backticks or by path, outside the Load section — and gates on the count not rising. A command can act on a reference without naming it (`/track` loads `tracing` and its whole procedure *is* the tracing method), so an uncited pair is a question, not a verdict. Lower the baseline when a trim lands; never raise it to make a push go through.

  The same check runs the pointer in reverse, and that half is a hard failure with no baseline: a command body that cites a reference its own load line doesn't name is sending the reader to a file the command never reads. That's what a trim leaves behind when it takes the load line and forgets the prose — 0.1.17 dropped `building` from `/clean` while two lines of `/clean` still pointed at it, and the ratchet couldn't see it because it only looked the other way. **A trim takes the pointers with it.**
- Originality gate: see CLAUDE.md.

---

## Testing changes locally

Plugin management uses the `claude plugin` CLI (no slash):

```bash
# Validate manifests:
claude plugin validate /path/to/morgan
claude plugin validate /path/to/morgan/plugin

# Reinstall to pick up structural changes (renames, manifest edits):
claude plugin uninstall morgan@morgan
claude plugin install morgan@morgan

# Content edits (command bodies, agent prompts, references) are picked up
# on the next slash-command invocation — no reinstall needed.
```

For end-to-end testing, use a dedicated sandbox dir (not the morgan repo itself, not your daily project). Run a full cycle: `/morgan:scope → /morgan:case → /morgan:pull → /morgan:clean → /morgan:camp`. Verify artefacts land in `.camp/` of the sandbox. Restart the Claude Code session if commands don't appear in autocomplete after install.

---

## Anti-patterns when extending

- **Adding a command for every concept.** Concepts go in references. Commands are workflows.
- **Granting tools an agent doesn't need.** Tilly doesn't need WebFetch. Charles doesn't need Playwright.
- **Reusing names from inspiration sources.** The originality gate exists to catch this.
- **Cosplay-heavy prose.** Voice rule above. RDR2 flavour is seasoning, not main course.
- **Skipping the smoke test.** A command that compiles isn't a command that works.
- **Forgetting the version bump.** Consumers won't see new behaviour without it.

---

## Shipping the vault server

The team knowledge base (`references/vault.md`) is backed by an MCP server the plugin ships. Unlike
everything else here, it's code.

- **Source is `vault/`** — TypeScript, tests that drive the server over JSON-RPC stdio against a
  throwaway git repo. The build is one file, `plugin/vault/server.mjs`, committed, because an
  installed plugin carries only `plugin/` and runs with nothing installed. `plugin.json` declares
  it under `mcpServers`, pointed at `${CLAUDE_PLUGIN_ROOT}/vault/server.mjs`.
- **`cd vault && npm run check`** runs typecheck, the suite against the source, a rebuild, the suite
  against the *built bundle*, and a diff that fails if the committed bundle is stale. The bundle
  test exists because the source passing once hid a bundle that threw on load (a CommonJS dependency
  needing a `require` shim). A `.githooks/pre-commit` (`git config core.hooksPath .githooks`) runs
  this whenever `vault/` or `plugin/vault/` is staged.
- **Adding a note type** (the deferred `decision`, `lesson`, …): add its schema under
  `vault/src/schema/`, register it in `schema/index.ts`, extend the gate tests, and teach the
  `vault` reference and the command that writes it. The gate (schema → limits → deny → secrets →
  dedup) is type-agnostic; a new type plugs into it.
- **Measuring the wiring:** `scripts/fixture/make-vault-fixture.sh` builds a project plus a seeded
  vault (a legit finding, an injection trap, a trail); `HARNESS_MCP=plugin scripts/harness.sh`
  runs a command against it with the plugin's server live. `--strict-mcp-config` suppresses a
  plugin's MCP server, so the default harness mode can't see the vault — that's why the plugin mode
  exists.
- **Nothing in the plugin names a host or a vendor.** The vault is a git URL in an environment
  variable. Keep it that way.
