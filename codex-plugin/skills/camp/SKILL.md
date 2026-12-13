---
name: camp
description: "Morgan workflow. Seal the session for the next agent. Update AGENTS.md, persist artefacts."
---

# $morgan:camp

Back to camp.

---

## Intent

The session is ending — or a milestone just landed — and the next agent starts fresh. They get no conversation history, no mental model, no context. Give them exactly what they need to continue. Nothing more, nothing less.

---

## Load skill

Before you do anything else, in this order:

1. Read [Morgan](../morgan/SKILL.md) in workflow mode. Resolve all references/ and templates/ paths below from that file’s directory.
2. Read `references/handing-off.md`. The process requires each applicable file in full. Reuse only the identical file from this installation if still fully visible and known unchanged in this session. After compaction, partial reads, changes or doubt, read it again. A summary or another command's method never counts.
3. If tools from the `morgan-vault` MCP server are present, also read `references/vault.md`. It governs how an in-flight trail reaches the rest of the team; the step below that writes one can't be run without it.

Don't start the work until they're read.

---

## Start

Use the user's request after the skill name as input. Expected input is `[notes]`.

If no notes were specified, assess the session and proceed with the process below.

---

## The process

### 1. Scan for unpersisted work

Check the conversation for significant work products that exist only in context:

- Formulas (scope, success criteria, approach).
- Scout findings and recommendations.
- Decisions and rationale. With authorization to share, preserve an accepted choice that constrains future work as a Vault decision. Include the source and when to revisit it. Skip unchanged decisions.
- Architecture or design work.
- Root cause analyses.
- **In-flight narrative** — on work still moving: what was tried, what it produced, what's ruled out, what's still open. Not a finished product, so it's the first thing to slip. If a `$morgan:track` ledger exists, it's already captured; otherwise seal it to `.camp/trail-<slug>.md` in the in-flight working log format (see `handing-off`). **If a vault is connected** (`vault` reference), the trail is also the team's to pick up: once it's in `.camp/`, `write` a `trail` note only if authorized to share it with the team. The `.camp/` copy stays the source — it survives when the vault can't take the write — so on `not_configured`, `project_unknown` or a refusal, keep it and say in the report that the team copy didn't land. Show the six sections and the written note's path in the seal report for the team to read after; never hold the seal waiting for a yes.
- When handing off a resumed team trail, retain the ticket key in the goal. Follow the Vault continuation rules to replace the exact open trail you read. Include the next experiment and what would disprove the current hypothesis.
- Anything that took substantial effort to produce.

**For each unpersisted item:** ask the user — "This exists only in conversation. Want me to save it?" Default to `.camp/` if they don't specify a location. Don't assume. Don't skip. Don't batch them — name each one specifically.

### 2. Assess current state

Answer these from what you know:
- What's in progress?
- What just completed?
- What's blocked or waiting?
- What's the logical next step?

If context is thin and you can't confidently answer these, use sub-agents to verify state:
- Check git status and recent commits for what actually changed.
- Verify key files exist and reflect what was discussed.

Be mindful of context. `$morgan:camp` is about sealing what you know, not starting new investigations. If you don't know the state of the project, that's a bigger problem than `$morgan:camp` can solve.

### 3. Update AGENTS.md

Update the project root `AGENTS.md` with current state:

- **Status** — what exists, what's in progress. Reflect reality, not plans.
- **Next** — specific next action. Not "continue working." What should the next agent do first?
- **Context** — 1–3 bullets of important context. Recent decisions, blockers, gotchas.
- **Commands** — verify these still work. Update if anything changed.
- **Structure** — update if files or directories changed.

Replace superseded Morgan status in place. Preserve standing rules and user-authored material. If session history matters, use the existing log or `.camp/history/context.md` for new local entries. Never relocate existing records automatically.

After sealing local trails, run `node "<Morgan skill directory>/camp-index.mjs" --write` from the project root if .camp exists. This refreshes the disposable index only in ignored storage. On failure keep the logs, report the gap and use the scan in `handing-off`.

### 4. Close out

If there's completed work — items done, tests passing, self-review done — commit it along with the updated `AGENTS.md`. Don't leave finished work uncommitted. Use sub-agents to verify if needed.

If work is genuinely in progress or the session is just reporting state, that's fine — not every `$morgan:camp` requires a commit. But "uncommitted changes" for completed work is a failure state. Either commit it, or be explicit about why it's not ready.

### 5. Verify

Before completing:

- [ ] All significant work products either saved or explicitly declined by user.
- [ ] Completed work committed (if applicable) — clean working tree.
- [ ] AGENTS.md exists and is current.
- [ ] Status reflects actual state (not stale).
- [ ] Next action is specific and actionable.
- [ ] Commands section has working commands.
- [ ] Work still in motion has an in-flight log in `.camp/` (or nothing's in motion).
- [ ] No claims of preserved work that only exists in conversation.

---

## When to camp

**Camp when:**
- The session is ending (user says goodbye, wrapping up).
- A major milestone completes (feature done, phase transition).
- Context is getting full and a fresh session is needed.
- Work is blocked and pausing.
- The user explicitly asks.

**Don't camp for:**
- Minor progress within a task.
- Quick questions or clarifications.
- No meaningful state change since last `$morgan:camp`.

---

## Anti-patterns

- **Too much detail.** This isn't full documentation. The next agent can explore. Focus on what's NOW and what's NEXT.
- **Vague next steps.** "Continue working" tells nothing. Be specific about the next action.
- **Stale information.** Wrong status is worse than no status. Verify before writing.
- **Skipping the work-product scan.** The whole point is nothing gets lost. Check the conversation.
- **Project history in AGENTS.md.** Settled history belongs in commits and docs — but in-flight state (what you've tried and ruled out on work still moving) belongs in a `.camp/` working log, found by scanning there. AGENTS.md stays current state + next action; the trail lives in `.camp/`, not in AGENTS.md and not in commits it never reached.
- **Claiming work is preserved.** If it's only in conversation, say so. Don't let the user think it's saved when it isn't.
- **Leaving completed work uncommitted.** If the work is done, commit it. "There are uncommitted changes" for finished work is a failure state, not a status update.

---

## Next

Session sealed. New formula → `$morgan:scope`. New bug → `$morgan:track`. Need to learn before committing → `$morgan:scout`.
