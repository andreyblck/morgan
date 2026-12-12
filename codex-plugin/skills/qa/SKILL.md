---
name: qa
description: "Morgan workflow. Browser/visual smoke check before declaring UI work done."
---

# $morgan:qa

Eyes on it before you walk away.

---

## Intent

Type-checking and tests verify code correctness. They don't verify whether the page actually looks right, the click actually works, the keyboard actually navigates. `$morgan:qa` runs the browser smoke before UI work is called done. If anything fails, back to `$morgan:pull`. Don't run `$morgan:clean` on UI work that hasn't been QA'd.

---

## Load skill

Before you do anything else, in this order:

1. Read [Morgan](../morgan/SKILL.md) in workflow mode. Resolve all references/ and templates/ paths below from that file’s directory.
2. Read `references/frontend-design.md` **in the same batch** as the affected files in `references/frontend/` (type.md, color.md, layout.md, interaction.md, motion.md, responsive.md, writing.md, hardening.md). For responsive tables request responsive.md, layout.md and hardening.md alongside the guide immediately. New screens, redesigns, full reviews or uncertainty require all eight. Follow up on any missed topics before starting. The process requires each applicable file in full. Reuse only the identical file from this installation if still fully visible and known unchanged in this session. After compaction, partial reads, changes or doubt, read it again. A summary or another command's method never counts.

Don't start the work until it's read.

---

## Start

Use the user's request after the skill name as input. Expected input is `[URL or local dev server, plus what to check]`.

If no URL or check was specified, STOP and ask: "What URL is the work running on, and what scenarios should I exercise? Golden path, plus any edge cases the formula calls out."

---

## Pre-flight

### 1. Confirm the dev server is running

If the work runs locally, confirm the dev server is up before opening the browser. Don't stare at a connection refused page and call it broken UI.

### 2. Confirm what to check

Get from the user (or the formula's success criteria):
- Golden path — what's the primary flow this UI is supposed to support?
- Edge cases — empty state, error state, loading state, very long content, very short content.
- Breakpoints — at minimum, smallest target viewport and typical desktop.
- Accessibility lane — does the work make claims about keyboard or screen reader?
- **Figma reference (optional)** — if a Figma URL is in the supplied input, in the formula, or referenced in `AGENTS.md`, **and a Figma MCP server is connected**, fetch the design context for the relevant frame via `get_design_context` (and `get_screenshot` when comparing). Add a smoke check: rendered UI matches Figma intent on layout, spacing, color, typography, interactive states. If no Figma reference or no MCP, skip — functional smoke is sufficient.

---

## The process

### 1. Delegate to Tilly

`$morgan:qa` is mostly Tilly's lane. Brief her:

- **URL or path** to the running app.
- **Scenarios** to exercise — golden path, edge cases.
- **Breakpoints** to check.
- **Pass/fail criteria** — concrete, observable.

Tilly drives the browser through the Playwright MCP tools, captures snapshots, reports console messages, and classifies findings.

### 2. The smoke checklist

Tilly's default smoke (or yours, if running directly):

- [ ] Page loads without errors.
- [ ] Console has no errors — warnings noted, not failed.
- [ ] Golden path executes end-to-end.
- [ ] Each edge case renders the expected state.
- [ ] Layout holds at the smallest target breakpoint.
- [ ] Layout holds at the typical desktop breakpoint.
- [ ] Tab key reaches every interactive element in a sensible order.
- [ ] Focus is visible on every focused element.
- [ ] Loading and error states actually render (don't just exist in the code).
- [ ] No regressions in adjacent UI that the work might have affected.

### 3. Capture evidence

For each finding:
- Screenshot or snapshot.
- Console message text.
- Reproduction steps (URL, viewport, action).

### 4. Classify findings

- **Critical** — blocking. Page doesn't load, golden path broken, console error in normal flow, layout collapse.
- **Major** — fix before declaring done. Edge case broken, missing focus state, accessibility gap.
- **Minor** — note and defer. Cosmetic alignment, non-blocking warning.

### 5. Decide

- Zero Critical, zero Major → QA passes. Move to `$morgan:clean`.
- Any Critical → back to `$morgan:pull`. Don't paper over it.
- Major → fix or get explicit user approval to defer.

---

## Output

A QA report:

```markdown
# QA: [feature name]

## Setup
- URL: [where it ran]
- Browser/viewport tested: [list]

## Findings
- **Critical:** [list with evidence] — or "none"
- **Major:** [list with evidence] — or "none"
- **Minor:** [list]

## Verdict
- [ ] QA passes — proceed to `$morgan:clean`
- [x] Back to `$morgan:pull` — Critical/Major listed above
```

---

## Persist

If findings are non-empty, save to `.camp/qa-<feature>.md`. If clean and trivial, a chat note is fine. Use judgment.

---

## Anti-patterns

- Calling UI work done without a browser actually opened.
- Trusting "looks fine in dev" without testing the smallest breakpoint.
- Skipping keyboard checks because "most users use a mouse."
- Filtering findings — Major becomes Minor by squinting.
- Running `$morgan:clean` on UI work before `$morgan:qa` passes.
- Doing QA on a stale build — confirm what you're testing matches what just got built.
- Hand-waving accessibility checks.

---

## Next

Findings? `$morgan:pull` the fixes, then `$morgan:qa` again. Clean? `$morgan:clean` to verify formula compliance, then `$morgan:camp`.
