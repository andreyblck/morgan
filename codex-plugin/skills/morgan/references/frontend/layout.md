## Spatial design and layout

Spacing creates hierarchy and rhythm. Arbitrary values create visual noise.

### 4pt base, not 8pt

8pt is too coarse — you need 12px constantly (between 8 and 16). Use 4pt for granularity.

**Scale:** 4, 8, 12, 16, 24, 32, 48, 64, 96px.

Name semantically (`--space-sm`, `--space-lg`), not by value (`--spacing-8`). Use `gap` instead of margins — eliminates margin collapse and cleanup hacks.

### The squint test

Blur your eyes or screenshot and blur. Can you still identify:
1. The most important element?
2. The second most important?
3. Clear groupings?

If everything looks the same weight blurred, hierarchy has failed.

### Hierarchy through multiple dimensions

Don't rely on size alone. Combine 2–3.

| Tool | Strong | Weak |
|---|---|---|
| **Size** | 3:1+ ratio | <2:1 ratio |
| **Weight** | Bold vs Regular | Medium vs Regular |
| **Color** | High contrast | Similar tones |
| **Position** | Top/left (primary) | Bottom/right |
| **Space** | Surrounded by whitespace | Crowded |

A heading that's larger, bolder, AND has more space above uses 3 dimensions — unmistakable.

### Cards are not required

Cards are overused. Spacing and alignment create visual grouping naturally. Use cards only when content is truly distinct and actionable, items need visual comparison in a grid, or content needs clear interaction boundaries. **Never nest cards inside cards** — use spacing, typography, subtle dividers for internal hierarchy.

### Grid systems

Self-adjusting grid (no breakpoints needed):

```css
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: var(--space-lg);
}
```

Columns are minimum 280px, as many as fit, leftovers stretch. For complex layouts, use named grid areas (`grid-template-areas`) and redefine at breakpoints.

### Container queries

Viewport queries are for page layouts. **Container queries are for components:**

```css
.card-container { container-type: inline-size; }

@container (min-width: 400px) {
  .card { grid-template-columns: 120px 1fr; }
}
```

Card in narrow sidebar stays compact, same card in main content expands — automatically.

### Optical adjustments

- **Text alignment.** Text at `margin-left: 0` looks indented due to letterform whitespace. Use a small negative margin (`-0.05em`) to optically align.
- **Icon centering.** Geometrically centered icons often look off-center. Play icons shift right; arrows shift toward their direction.

### Touch targets vs visual size

Buttons can look small but need 44px minimum touch targets. Use pseudo-elements:

```css
.icon-button {
  width: 24px; height: 24px;
  position: relative;
}

.icon-button::before {
  content: '';
  position: absolute;
  inset: -10px;  /* Expand tap target to 44px */
}
```

### Depth and elevation

Create semantic z-index scales (dropdown → sticky → modal-backdrop → modal → toast → tooltip) instead of arbitrary numbers. For shadows, create a consistent elevation scale (sm → md → lg → xl). **Shadows should be subtle** — if you can clearly see it, it's too strong.

---
