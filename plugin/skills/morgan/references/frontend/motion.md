## Motion design

Motion is perception engineering. It communicates state, provides feedback, and creates perceived performance.

### Duration: the 100/300/500 rule

| Duration | Use | Examples |
|---|---|---|
| 100–150ms | Instant feedback | Button press, toggle, color change |
| 200–300ms | State changes | Menu open, tooltip, hover |
| 300–500ms | Layout changes | Accordion, modal, drawer |
| 500–800ms | Entrances | Page load, hero reveals |

Exit animations are faster than entrances — use ~75% of enter duration.

### Easing: natural deceleration

Don't use `ease`. Real objects decelerate smoothly via friction:

```css
--ease-out-quart: cubic-bezier(0.25, 1, 0.5, 1);    /* Smooth, refined */
--ease-out-quint: cubic-bezier(0.22, 1, 0.36, 1);   /* Snappier */
--ease-out-expo:  cubic-bezier(0.16, 1, 0.3, 1);    /* Confident */
```

Use ease-out for entrances, ease-in for exits, ease-in-out for toggles.

**Never bounce or elastic** — trendy in 2015, tacky now. Real objects don't bounce when they stop. Overshoot draws attention to the animation itself rather than the content.

### Only animate transform and opacity

Everything else causes layout recalculation. For height animations (accordions), use `grid-template-rows: 0fr → 1fr` instead of animating `height`.

### Staggered animations

Use CSS custom properties: `animation-delay: calc(var(--i, 0) * 50ms)` with `style="--i: 0"` on each item. Cap total stagger time — 10 items at 50ms = 500ms. For many items, reduce per-item delay or cap staggered count.

### Reduced motion (not optional)

Vestibular disorders affect ~35% of adults over 40.

```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
}
```

Preserve functional animations (progress bars, spinners, focus indicators) — just without spatial movement.

### Perceived performance

**Nobody cares how fast your site is — just how fast it feels.**

**The 80ms threshold:** brains buffer sensory input for ~80ms. Anything under feels instant. Target for micro-interactions.

**Strategies:**
- **Preemptive start.** Begin transitions while loading (skeleton UI, iOS app zoom).
- **Early completion.** Show content progressively — don't wait for everything.
- **Optimistic UI.** Update immediately, sync later.

**Easing affects perceived duration.** Ease-in (accelerating toward completion) makes tasks feel shorter — peak-end effect weights final moments.

**Caution:** too-fast responses decrease perceived value. Users distrust instant results for complex operations. Sometimes brief delay signals "real work." Example: a search that returns in 10ms feels broken; 200–400ms feels like it actually searched. A payment processing screen that resolves instantly feels insecure; 1–2 seconds with progress feels trustworthy.

Don't use `will-change` preemptively — only when animation is imminent (`:hover`, `.animating`). Use Intersection Observer for scroll-triggered animations; unobserve after animating once.

---
