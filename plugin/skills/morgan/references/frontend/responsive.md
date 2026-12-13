## Responsive design

### Mobile-first

Start with base styles for mobile; use `min-width` queries to layer complexity. Desktop-first (`max-width`) means mobile loads unnecessary styles first.

### Breakpoints: content-driven

Don't chase device sizes — let content tell you where to break. Start narrow, stretch until design breaks, add breakpoint there. Three usually suffice (640, 768, 1024px). Use `clamp()` for fluid values without breakpoints.

### Detect input method, not just screen size

Screen size doesn't tell you input method:

```css
@media (pointer: fine) {
  .button { padding: 8px 16px; }
}

@media (pointer: coarse) {
  .button { padding: 12px 20px; }  /* Larger touch target */
}

@media (hover: hover) {
  .card:hover { transform: translateY(-2px); }
}

@media (hover: none) {
  .card { /* Use :active instead */ }
}
```

**Critical:** don't rely on hover for functionality. Touch users can't hover.

### Safe areas

Modern phones have notches, rounded corners, home indicators:

```css
body {
  padding-top: env(safe-area-inset-top);
  padding-bottom: env(safe-area-inset-bottom);
  padding-left: env(safe-area-inset-left);
  padding-right: env(safe-area-inset-right);
}

.footer {
  padding-bottom: max(1rem, env(safe-area-inset-bottom));
}
```

Enable: `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`.

### Responsive images

```html
<img
  src="hero-800.jpg"
  srcset="hero-400.jpg 400w, hero-800.jpg 800w, hero-1200.jpg 1200w"
  sizes="(max-width: 768px) 100vw, 50vw"
  alt="Hero image"
>
```

Use `<picture>` for art direction (different crops/compositions):

```html
<picture>
  <source media="(min-width: 768px)" srcset="wide.jpg">
  <source media="(max-width: 767px)" srcset="tall.jpg">
  <img src="fallback.jpg" alt="...">
</picture>
```

### Testing: don't trust DevTools alone

DevTools misses actual touch interactions, real CPU/memory constraints, network latency, font rendering differences, browser chrome. Test on at least one real iPhone, one real Android, tablet if relevant. Cheap Android phones reveal performance issues simulators hide.

---
