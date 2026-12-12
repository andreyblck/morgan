## Typography

Typography is the first system you establish. Poor type hierarchy creates confusion in every feature you ship.

### Vertical rhythm

Line-height should be the base unit for ALL vertical spacing. If body text has `line-height: 1.5` on `16px` type (= 24px), all spacing should be multiples of 24px. Text and space share a mathematical foundation. Breaks in rhythm feel jarring even when users can't articulate why.

### Modular scale

Too many similar sizes (14px, 15px, 16px, 18px) create muddy hierarchy. Use 5 sizes with clear contrast.

| Role | Size | Use |
|---|---|---|
| xs | 0.75rem | Captions, legal |
| sm | 0.875rem | Secondary UI, metadata |
| base | 1rem | Body text |
| lg | 1.25–1.5rem | Subheadings, lead |
| xl+ | 2–4rem | Headlines, hero |

Popular ratios: 1.25 (major third), 1.333 (perfect fourth), 1.5 (perfect fifth). Pick one, commit.

### Readability and measure

Use `ch` units for measure: `max-width: 65ch` for optimal readability (45–75 characters per line). Line-height scales inversely with line length — narrow columns need tighter leading (1.4), wide columns need more (1.7). Increase line-height by 0.05–0.1 for light text on dark backgrounds — perceived weight is lighter, needs more breathing room.

### Font selection

**Avoid invisible defaults:** Inter, Roboto, Open Sans, Lato, Montserrat — everywhere and generic.

**Better alternatives:**
- Instead of Inter → Instrument Sans, Plus Jakarta Sans, Outfit.
- Instead of Roboto → Onest, Figtree, Urbanist.
- Instead of Open Sans → Source Sans 3, Nunito Sans, DM Sans.
- For editorial / premium → Fraunces, Newsreader, Lora.

**System fonts are underrated.** `-apple-system, BlinkMacSystemFont, "Segoe UI", system-ui` loads instantly, looks native, is highly readable. Consider for apps where performance > personality.

### Font pairing

Often you don't need a second font. One family in multiple weights creates cleaner hierarchy than two competing typefaces. Only pair when you need genuine contrast (display headlines + body serif).

When pairing, contrast on multiple axes: serif + sans (structure), geometric + humanist (personality), condensed + wide (proportion). Never pair similar-but-not-identical fonts — creates tension without hierarchy.

### Web font loading

Layout shift destroys perceived quality. Fix it:

```css
@font-face {
  font-family: 'CustomFont';
  src: url('font.woff2') format('woff2');
  font-display: swap;
}

/* Match fallback metrics to minimize shift */
@font-face {
  font-family: 'CustomFont-Fallback';
  src: local('Arial');
  size-adjust: 105%;
  ascent-override: 90%;
  descent-override: 20%;
  line-gap-override: 10%;
}

body {
  font-family: 'CustomFont', 'CustomFont-Fallback', sans-serif;
}
```

### Fluid type

Use `clamp(min, preferred, max)` for responsive sizing. Middle value (e.g., `5vw + 1rem`) controls scaling rate — higher vw = faster scaling. Add rem offset so it doesn't collapse to 0 on small screens.

**When NOT to use:** button text, labels, UI elements (should be consistent), very short text, precise breakpoint control.

### OpenType features

```css
.data-table { font-variant-numeric: tabular-nums; }  /* Align numbers */
.recipe-amount { font-variant-numeric: diagonal-fractions; }
abbr { font-variant-caps: all-small-caps; }
code { font-variant-ligatures: none; }
body { font-kerning: normal; }
```

### Typography accessibility

- **Never disable zoom.** `user-scalable=no` breaks accessibility.
- **Use rem/em for font sizes.** Respects user browser settings. Never `px` for body text.
- **Minimum 16px body text.** Smaller strains eyes and fails WCAG on mobile.
- **Touch targets.** Text links need padding or line-height creating 44px+ tap targets.

---
