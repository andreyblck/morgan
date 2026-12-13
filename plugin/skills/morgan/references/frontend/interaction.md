## Interaction design

### The eight interactive states

Every interactive element needs all eight.

| State | When | Treatment |
|---|---|---|
| **Default** | At rest | Base styling |
| **Hover** | Pointer over (not touch) | Subtle lift, color shift |
| **Focus** | Keyboard / programmatic | Visible ring |
| **Active** | Being pressed | Pressed in, darker |
| **Disabled** | Not interactive | Reduced opacity, no pointer |
| **Loading** | Processing | Spinner, skeleton |
| **Error** | Invalid | Red border, icon, message |
| **Success** | Completed | Green check, confirmation |

**The common miss:** designing hover without focus, or vice versa. They're different. Keyboard users never see hover states.

### Focus rings

Never `outline: none` without a replacement. Use `:focus-visible`:

```css
button:focus { outline: none; }
button:focus-visible {
  outline: 2px solid var(--color-accent);
  outline-offset: 2px;
}
```

Requirements: high contrast (3:1 minimum), 2–3px thick, offset from element, consistent across all interactive elements.

### Form design

- **Placeholders aren't labels.** They disappear on input. Always use a visible `<label>`.
- **Validate on blur**, not every keystroke (exception: password strength).
- Place errors **below** fields with `aria-describedby` connecting them.

### Loading states

**Optimistic updates.** Show success immediately; rollback on failure. Use for low-stakes actions (likes, follows), not payments or destructive actions.

**Skeleton screens > spinners** — they preview content shape and feel faster.

### Modals: use native dialog

```javascript
const dialog = document.querySelector('dialog');
dialog.showModal();  // Focus trap, Escape closes
```

Or `inert` on background content when modal is open.

### Popover API

For tooltips, dropdowns, non-modal overlays:

```html
<button popovertarget="menu">Open menu</button>
<div id="menu" popover>
  <button>Option 1</button>
</div>
```

Benefits: light-dismiss, proper stacking, no z-index wars, accessible by default.

### Destructive actions: undo > confirm

Undo is better than confirmation dialogs — users click through confirmations mindlessly. Remove from UI immediately, show undo toast, actually delete after toast expires. Use confirmation only for truly irreversible, high-cost, or batch operations.

### Keyboard navigation

**Roving tabindex** for component groups (tabs, menus, radio groups):

```html
<div role="tablist">
  <button role="tab" tabindex="0">Tab 1</button>
  <button role="tab" tabindex="-1">Tab 2</button>
</div>
```

Arrow keys move within. Tab moves to the next component. Provide skip links (`<a href="#main-content">Skip to main content</a>`) — hide off-screen, show on focus.

### Gesture discoverability

Swipe-to-delete is invisible. Hint: partially reveal (button peeking), onboarding (coach marks), always provide visible fallback (menu with "Delete"). Don't rely on gestures as the only way.

---
