## UX writing

### Button labels

Never use "OK", "Submit", or "Yes/No". Use specific verb + object.

| Bad | Good | Why |
|---|---|---|
| OK | Save changes | Says what happens |
| Submit | Create account | Outcome-focused |
| Yes | Delete message | Confirms action |
| Cancel | Keep editing | Clarifies what "cancel" means |

For destructive actions, name the destruction: "Delete" not "Remove" (delete is permanent). "Delete 5 items" not "Delete selected" (show count).

### Error messages: the formula

Every error answers: (1) what happened? (2) why? (3) how to fix?

| Situation | Template |
|---|---|
| Format error | "[Field] needs to be [format]. Example: [example]" |
| Missing required | "Please enter [what's missing]" |
| Permission denied | "You don't have access to [thing]. [Alternative]" |
| Network error | "We couldn't reach [thing]. Check connection and [action]" |
| Server error | "Something went wrong on our end. We're looking into it. [Alternative]" |

Don't blame the user: "Please enter a date in MM/DD/YYYY format" not "You entered an invalid date."

### Empty states

Empty states are onboarding moments: (1) acknowledge, (2) explain value, (3) provide action.

"No projects yet. Create your first one to get started." Not "No items."

### Voice vs tone

**Voice** is brand personality — consistent everywhere. **Tone** adapts.

| Moment | Tone |
|---|---|
| Success | Celebratory, brief: "Done. Changes are live." |
| Error | Empathetic, helpful: "That didn't work. Here's what to try…" |
| Loading | Reassuring: "Saving your work…" |
| Destructive | Serious, clear: "Delete this project? Can't be undone." |

Never use humor for errors — users are already frustrated.

### Writing for accessibility

- **Link text** must stand alone: "View pricing plans" not "Click here."
- **Alt text** describes information: "Revenue increased 40% in Q4" not "Chart." `alt=""` for decorative.
- **Icon buttons** need `aria-label`.

### Writing for translation

| Language | Expansion |
|---|---|
| German | +30% |
| French | +20% |
| Finnish | +30–40% |
| Chinese | −30% (fewer chars, same width) |

Keep numbers separate ("New messages: 3" not "You have 3 new messages"). Use full sentences as single strings. Avoid abbreviations. Give translators context.

### Terminology

Pick one term, stick with it. Delete / Remove / Trash → Delete. Settings / Preferences / Options → Settings. Sign in / Log in / Enter → Sign in. Build a glossary and enforce it. Variety creates confusion.

### Avoid redundant copy

If the heading explains it, the intro is redundant. If the button is clear, don't explain it again. Say it once, say it well.

---
