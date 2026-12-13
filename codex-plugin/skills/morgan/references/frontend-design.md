# Frontend design

Intentionality, not intensity.

Loaded when the task involves UI, CSS, visual design, or building user interfaces. Triggered during `$morgan:scope` (design direction), `$morgan:pull` (building), `$morgan:clean` (verification), and `$morgan:qa`.

---

## Quick reference

| Domain | Critical numbers |
|---|---|
| **Contrast** | 4.5:1 text, 3:1 large text/UI (WCAG AA) |
| **Touch targets** | 44×44px minimum |
| **Spacing scale** | 4, 8, 12, 16, 24, 32, 48, 64, 96px |
| **Animation** | 100–150ms feedback, 200–300ms state, 300–500ms layout |
| **Typography** | 5 sizes, 1.25–1.5 scale ratio, 65ch measure |
| **Performance** | LCP < 2.5s, INP < 200ms, CLS < 0.1 |
| **Perception** | 80ms instant threshold |

---

## Why this matters

Design is engineering for human perception. The same discipline that makes code reliable makes interfaces usable — systems thinking, precise constraints, measurable outcomes. Most frontend bugs aren't code bugs; they're understanding bugs. The developer didn't grasp how humans see, read, touch, and wait.

Every design decision traces back to biological and cognitive constraints. OKLCH exists because human vision isn't linear. The 4pt spacing scale exists because 8pt can't express 12px. The 80ms animation threshold exists because that's how fast brains synchronize perception. These aren't preferences — they're physics.

**Strategic priorities (in order):**
1. **Hierarchy clarity** — Can users identify what matters in under 2 seconds?
2. **Accessibility compliance** — WCAG AA is the floor, not the ceiling.
3. **Performance budget** — Fast interfaces feel more polished than slow beautiful ones.
4. **Design system coherence** — Consistency reduces decision fatigue and maintenance cost.
5. **Edge case resilience** — Production designs handle long text, errors, and i18n.

---

## Design direction

Every interface needs an aesthetic direction with intentionality. Before touching code:

- **Purpose:** What problem does this solve? Who uses it? When and why?
- **Tone:** Pick a direction — brutally minimal, maximalist, retro-futuristic, organic, luxury, playful, editorial, brutalist, art deco, soft pastel, industrial.
- **Differentiation:** What makes this unforgettable? The one thing users remember?
- **Constraints:** Technical requirements, performance budgets, accessibility standards.

Bold maximalism and refined minimalism both work. Chaos without strategy is just loud. Minimalism without thought is just empty. Every choice — color, size, space, motion — should have a reason that traces back to helping the user.

---

## The AI slop test

**The test:** if someone saw this interface and immediately said "AI made this," the design has failed. A distinctive interface should make someone ask "how was this made?" not "which AI made this?"

### Color tells
- Purple-to-blue gradients on dark backgrounds.
- Cyan-on-dark with neon accents.
- Gradient text for "impact" — especially on metrics or headings.
- Dark mode with glowing accents as default (requires no design decisions).
- Gray text on colored backgrounds.

### Typography tells
- Generic fonts: Inter, Roboto, Arial, Open Sans, system defaults everywhere.
- Monospace as lazy shorthand for "technical / developer" vibes.
- Large icons with rounded corners above every heading.

### Layout tells
- Hero metric layout: big number, small label, supporting stats, gradient accent.
- Identical card grids: same-sized cards with icon + heading + text, repeated endlessly.
- Everything wrapped in cards. Nested cards inside cards.
- Everything centered.
- Same spacing everywhere — no rhythm, no hierarchy.

### Effect tells
- Glassmorphism everywhere: blur effects, glass cards, glow borders.
- Rounded elements with thick colored border on one side.
- Sparklines as decoration (tiny charts conveying nothing).
- Rounded rectangles with generic drop shadows.
- Modals as default pattern.

### Interaction tells
- Every button primary (hierarchy requires variation).
- Bounce or elastic easing (dated and tacky).
- Redundant information — headers restating content.

---

## Required reading by task

Keep this guide and its quality checks for every UI task. Before starting, read each matching file relative to this guide. Combine topics and add any newly affected ones as scope becomes clear. Read all eight for new screens, redesigns, comprehensive UI reviews or uncertain scope.

- `frontend/type.md` — fonts, scales, rhythm, readability and font loading
- `frontend/color.md` — palette, contrast, tokens and dark mode
- `frontend/layout.md` — spacing, hierarchy, grids, containers, elevation and touch targets
- `frontend/interaction.md` — components, states, controls, focus, keyboard and gestures
- `frontend/motion.md` — animation, reduced motion and perceived performance
- `frontend/responsive.md` — breakpoints, input methods, safe areas, images and device tests
- `frontend/writing.md` — labels, errors, empty states, accessible copy and translation
- `frontend/hardening.md` — overflow, tables, i18n, errors, disclosure, edge cases and performance

For a responsive table read responsive, layout and hardening together. For accessibility work include every affected domain.

## Second-order effects

Every design decision has consequences beyond the immediate.

### Hierarchy decisions
- **First order:** This element is larger.
- **Second order:** Everything else feels less important.
- **Third order:** Users miss secondary actions.
- **Mitigation:** Limit primary elements to 1 per view. 2–3 hierarchy levels max.

### Color palette expansion
- **First order:** More variety.
- **Second order:** More design decisions per feature.
- **Third order:** Inconsistent application, maintenance burden.
- **Mitigation:** Justify every color. Default to constraining the palette, not expanding it.

### Animation addition
- **First order:** More engaging interactions.
- **Second order:** Performance overhead, motion fatigue.
- **Third order:** Accessibility issues for motion-sensitive users.
- **Mitigation:** Animate with purpose. Always provide reduced-motion alternative.

### Component extraction
- **First order:** Reusable component.
- **Second order:** Maintenance overhead, version management.
- **Third order:** Resistance to changes that break existing uses.
- **Mitigation:** Extract when 3+ uses exist. Don't prematurely extract.

### Dark mode support
- **First order:** Theme toggle users want.
- **Second order:** Double the testing surface, token complexity.
- **Third order:** Inconsistent application across features over time.
- **Mitigation:** Design for dark mode from the start. Semantic tokens. Test both continuously.

---

## Connection map

These principles reinforce each other:

**Human perception** → drives OKLCH adoption, 80ms thresholds, vertical rhythm, squint test.

**Consistency** → generates design tokens, typography systems, spacing scales, terminology rules.

**Progressive disclosure** → connects interaction design, onboarding, responsive adaptation, cognitive load limits.

**Accessibility** → touches every domain: color contrast, focus management, reduced motion, semantic HTML, keyboard navigation.

**Performance** → intersects with motion (transform/opacity only), images (lazy loading, srcset), fonts (loading strategies), bundle size.

OKLCH isn't just about color — it connects to accessibility (predictable contrast), theming (consistent lightness steps), and dark mode (reliable shade generation). The 4pt spacing system connects to typography (12px often needed), responsive design (finer granularity), and vertical rhythm (easier multiples).

---

## Anti-patterns

### Typography
- Overused fonts as lazy choice (Inter, Roboto, Arial, Open Sans).
- Monospace as "developer" aesthetic.
- Too many similar sizes creating muddy hierarchy.
- More than 2–3 font families per project.
- Decorative fonts for body text.
- Gradient text for "impact."

### Color
- AI palette: cyan-on-dark, purple-to-blue gradients, neon accents.
- Gray text on colored backgrounds (use shade of background).
- Pure black (`#000`) or pure white (`#fff`) for large areas.
- Color alone to convey information.
- Heavy alpha/transparency (incomplete palette).
- Inverting light mode for dark mode.

### Layout
- Everything wrapped in cards. Cards inside cards.
- Identical card grids. Hero metric layout template.
- Centering everything. Same spacing everywhere.
- Glassmorphism, glow borders, sparklines as decoration.
- Rounded rectangles with generic drop shadows.

### Interaction
- Every button primary (hierarchy requires variation).
- Removing focus indicators without replacement.
- Placeholders as labels.
- Touch targets < 44×44px.
- Generic error messages.
- Custom controls without ARIA / keyboard.
- Modals as default pattern (prefer inline solutions).

### Motion
- Animating layout properties (width, height, padding).
- Bounce or elastic easing.
- Animation without purpose. Animating everything.
- Ignoring `prefers-reduced-motion`.
- Durations > 500ms for UI feedback.

---

## Quality checks

### Before building
- [ ] Design direction established (purpose, tone, differentiation).
- [ ] Typography system defined (5 sizes, scale ratio, font selection).
- [ ] Color palette complete (primary, neutral, semantic, surface).
- [ ] Spacing scale established (4pt base).
- [ ] Token architecture defined (primitive + semantic layers).
- [ ] Production hardening strategy planned.

### Before shipping
- [ ] **AI Slop Test** — Does this look AI-generated? Check all tells.
- [ ] Contrast ratios meet WCAG AA (4.5:1 text, 3:1 large text/UI).
- [ ] Focus indicators visible for keyboard (3:1 contrast, 2–3px thick).
- [ ] Touch targets 44×44px minimum on touch devices.
- [ ] All 8 interactive states designed (default through success).
- [ ] Reduced motion alternative provided.
- [ ] Responsive at all breakpoints (mobile, tablet, desktop).
- [ ] Text overflow handled (truncation, wrapping, line-clamp).
- [ ] Empty states helpful and actionable.
- [ ] Error states helpful with recovery path.
- [ ] Loading states clear with progress indication.
- [ ] i18n ready: expansion budget, RTL support, proper formatting.
- [ ] Keyboard navigation works (tab order, no traps, skip links).
- [ ] Screen reader support (ARIA labels, semantic HTML, alt text).
- [ ] Performance passing (CLS < 0.1, LCP < 2.5s, no layout thrashing).
- [ ] Real device testing (not just DevTools).
