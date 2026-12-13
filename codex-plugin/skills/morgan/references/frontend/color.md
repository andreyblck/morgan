## Color and contrast

Color is perception, not decoration. Poor color choices create accessibility failures and maintenance debt.

### Why OKLCH, not HSL

Human vision isn't linear. HSL's 50% lightness in yellow looks bright while 50% in blue looks dark. OKLCH is perceptually uniform — equal lightness steps look equal across all hues.

```css
/* OKLCH: lightness (0–100%), chroma (0–0.4+), hue (0–360) */
--color-primary: oklch(60% 0.15 250);       /* Blue */
--color-primary-light: oklch(85% 0.08 250); /* Lighter — reduce chroma */
--color-primary-dark: oklch(35% 0.12 250);  /* Darker */
```

**Key rule:** as lightness approaches extremes (white/black), reduce chroma. High chroma at 85% lightness looks garish — needs ~0.08 chroma, not the 0.15 of base.

### Tinted neutrals

Pure gray is dead. Add a subtle brand hue to all neutrals:

```css
/* Dead grays (no personality) */
--gray-100: oklch(95% 0 0);

/* Warm-tinted (hint of warmth) */
--gray-100: oklch(95% 0.01 60);
--gray-900: oklch(15% 0.01 60);

/* Cool-tinted (hint of blue) */
--gray-100: oklch(95% 0.01 250);
--gray-900: oklch(15% 0.01 250);
```

Chroma is tiny (0.01) but perceptible. Creates subconscious cohesion between brand and UI. **Never use pure black (`#000`) or pure white (`#fff`).** They don't exist in nature.

### Palette structure

| Role | Purpose | Scale |
|---|---|---|
| **Primary** | Brand, CTAs, key actions | 1 color, 3–5 shades |
| **Neutral** | Text, backgrounds, borders | 9–11 shade scale (tinted) |
| **Semantic** | Success, error, warning, info | 4 colors, 2–3 shades each |
| **Surface** | Cards, modals, overlays | 2–3 elevation levels |

Skip secondary/tertiary unless genuinely needed. Most apps work with one accent color. More creates decision fatigue.

### The 60-30-10 rule

Visual weight, not pixel count:
- **60%** — neutral backgrounds, white space, base surfaces.
- **30%** — secondary colors — text, borders, inactive states.
- **10%** — accent — CTAs, highlights, focus states.

Overusing accent kills its power. Accent works because it's rare.

### Contrast requirements (WCAG)

| Content type | AA minimum | AAA target |
|---|---|---|
| Body text | 4.5:1 | 7:1 |
| Large text (18px+, or 14px bold) | 3:1 | 4.5:1 |
| UI components, icons | 3:1 | 4.5:1 |

**Production gotchas:**
- Placeholder text needs 4.5:1 — that light gray placeholder fails WCAG.
- Gray text on colored backgrounds looks washed out — use a darker shade of the background color.
- Red/green for status: 8% of men can't distinguish — pair with icons or labels.
- Blue on red vibrates visually.
- Yellow on white almost always fails.
- Thin light text on images has unpredictable contrast.

### Dark mode is not inverted

| Light mode | Dark mode |
|---|---|
| Shadows for depth | Lighter surfaces for depth (no shadows) |
| Dark text on light | Light text on dark (reduce font weight) |
| Vibrant accents | Desaturate accents slightly |
| White backgrounds | Never pure black — `oklch(12–18%)` |

```css
:root[data-theme="dark"] {
  --surface-1: oklch(15% 0.01 250);
  --surface-2: oklch(20% 0.01 250);  /* "Higher" = lighter */
  --surface-3: oklch(25% 0.01 250);
  --body-weight: 350;  /* Reduce from 400 */
}
```

### Token architecture

Two layers: **primitive tokens** (`--blue-500`) and **semantic tokens** (`--color-primary: var(--blue-500)`). For dark mode, only redefine the semantic layer. Primitives stay constant.

### Alpha is a design smell

Heavy use of transparency usually means an incomplete palette. Creates unpredictable contrast, performance overhead, and inconsistency. Define explicit overlay colors for each context. Exception: focus rings and interactive states where see-through is needed.

---
