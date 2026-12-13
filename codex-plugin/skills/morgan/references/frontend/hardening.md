## Production hardening

Designs that only work with perfect data aren't production-ready.

### Text overflow

```css
/* Single line with ellipsis */
.truncate {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* Multi-line clamp (vendor prefix required — no unprefixed version) */
.line-clamp {
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

/* Prevent flex/grid overflow */
.flex-item, .grid-item {
  min-width: 0;  /* Allow shrinking below content size */
}
```

### Internationalization

**Text expansion:** add 30–40% space budget. Use flexbox/grid that adapts. Never fixed widths on text containers.

**RTL support** (logical properties):

```css
margin-inline-start: 1rem;  /* Not margin-left */
padding-inline: 1rem;       /* Not padding-left/right */
```

**Date/time formatting:**

```javascript
new Intl.DateTimeFormat('en-US').format(date);  // 1/15/2024
new Intl.DateTimeFormat('de-DE').format(date);  // 15.1.2024
```

**Pluralization:** never `${count} item${count !== 1 ? 's' : ''}`. Use an i18n library that handles complex plural rules.

### Error handling

**API errors by status:** 400 → validation errors. 401 → redirect to login. 403 → permission error. 404 → not-found state. 429 → rate-limit message. 500 → generic error with support.

**Form validation:** inline errors near fields, clear messages, suggest corrections, preserve input on error.

### Progressive disclosure

Use `<details>/<summary>` for expandable content — native, accessible, no JS:

```html
<details>
  <summary>Advanced options</summary>
  <div class="details-content">
    <!-- Content revealed on click -->
  </div>
</details>
```

### Responsive tables

For tables that overflow on mobile, use `data-label` to create stacked card layouts:

```html
<td data-label="Price">$29.99</td>
```

```css
@media (max-width: 640px) {
  td::before {
    content: attr(data-label);
    font-weight: bold;
    display: block;
  }
}
```

### Edge cases

Test with: very long text (100+ chars), very short text (empty, single char), special characters (emoji, RTL, accents), large datasets (1000+ items), network failures, concurrent operations, no permissions. Don't load all 10,000 items at once — paginate or virtualize.

### Performance targets

**Core Web Vitals:** LCP < 2.5s, FID/INP < 100ms / < 200ms, CLS < 0.1.

**Images:** WebP/AVIF, proper sizing, lazy loading below fold, srcset, 80–85% quality compression.

**JavaScript:** code split, tree shake, dynamic imports for heavy components, remove unused dependencies.

**Fonts:** `font-display: swap`, subset, preload critical, limit weights loaded.

**Layout:** never read then write layout properties in loops (causes thrashing). Batch reads, then writes. Use `content-visibility: auto` for long lists.

---
