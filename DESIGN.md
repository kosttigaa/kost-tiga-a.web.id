---
version: "alpha"
name: Kost Tiga A
description: Warm Ivory and Forest Pine visual identity for the Kost Tiga A public website and management dashboard.
colors:
  primary: "#354c3f"
  on-primary: "#fffdf8"
  primary-container: "#eeeadf"
  on-primary-container: "#1f3028"
  secondary: "#526b5b"
  on-secondary: "#fffdf8"
  tertiary: "#d8c391"
  on-tertiary: "#1f3028"
  surface: "#f6f3eb"
  surface-container: "#fffdf8"
  surface-container-high: "#eeeadf"
  on-surface: "#242d29"
  on-surface-variant: "#515651"
  outline: "#e8e1d1"
  error: "#9e5f4b"
  on-error: "#fffdf8"
  accent-violet: "#5339c0"
  on-accent-violet: "#ffffff"
typography:
  display-lg:
    fontFamily: Manrope
    fontSize: 48px
    fontWeight: "800"
    lineHeight: 52px
    letterSpacing: -0.04em
  headline-md:
    fontFamily: Manrope
    fontSize: 24px
    fontWeight: "700"
    lineHeight: 30px
    letterSpacing: -0.025em
  body-md:
    fontFamily: DM Sans
    fontSize: 16px
    fontWeight: "400"
    lineHeight: 26px
  label-sm:
    fontFamily: DM Sans
    fontSize: 13px
    fontWeight: "700"
    lineHeight: 18px
rounded:
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.md}"
    padding: 12px
  button-primary-hover:
    backgroundColor: "{colors.on-primary-container}"
    textColor: "{colors.on-primary}"
  button-secondary:
    backgroundColor: "{colors.surface-container}"
    textColor: "{colors.on-surface}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.md}"
    padding: 12px
  button-accent:
    backgroundColor: "{colors.tertiary}"
    textColor: "{colors.on-tertiary}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
    padding: 12px
  button-cta-violet:
    backgroundColor: "{colors.accent-violet}"
    textColor: "{colors.on-accent-violet}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
    padding: 12px
  card-surface:
    backgroundColor: "{colors.surface-container}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.xl}"
    padding: 24px
  badge-muted:
    backgroundColor: "{colors.surface-container-high}"
    textColor: "{colors.on-surface-variant}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
  alert-error:
    backgroundColor: "{colors.error}"
    textColor: "{colors.on-error}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.md}"
---

## Overview

Kost Tiga A balances editorial warmth with operational clarity for two women-only boarding houses (Kost Putri Athaya and Kost Putri Alya) and their internal management dashboard. Warm ivory surfaces reduce glare, while deep forest pine anchors primary actions and status indicators.

## Colors

- **Warm Ivory (`#f6f3eb` / `#fffdf8`)**: Primary page canvas and elevated card backgrounds (`dashboard/src/index.css`).
- **Forest Pine (`#354c3f` / `#1f3028`)**: Primary buttons, active navigation pills, and high-contrast focus rings.
- **Warm Sand (`#d8c391` / `#eeeadf`)**: Highlight cards, secondary containers, and the signature `3A` mark.
- **Public Theme Variants (`index.html`, `2.html`–`6.html`)**: Server-selected visitor themes share a consistent layout grammar while varying palette tokens (default violet `#5339c0` / lilac `#f8f5ff` through five alternate schemes).

## Typography

- **Headings (`Manrope`)**: Tight negative tracking (`-0.025em` to `-0.04em`), bold/extrabold weights (`700`–`800`), clear visual hierarchy without skipped heading levels.
- **Body & UI (`DM Sans`)**: Readable `16px` base inputs on mobile to prevent iOS Safari auto-zoom, crisp numeric legibility for rent amounts and room badges.

## Layout

- **Public Site**: Single-column mobile flow expanding to asymmetric `1120px` max-width grids (`wrap`), `44px × 44px` minimum touch targets on mobile/coarse pointers, and intrinsic `width`/`height` image sizing to prevent CLS.
- **Dashboard**: Responsive `max-w-6xl` workspace with horizontal scrollable pill tabs on narrow viewports and bottom-safe print styles for A4 receipts (`#receipt-area`).

## Shapes

- Cards and modals use `16px`–`24px` radii; form inputs use `12px`; status chips, navigation pills, and CTA buttons use `full` (`9999px`) or `12px`.

## Motion & Micro-interaction

- Subtle `150ms`–`180ms` hover and focus transitions. All animations, smooth scrolling, and carousel scroll behavior collapse immediately under `@media (prefers-reduced-motion: reduce)`.

## Components

- **Buttons & Focus**: Every interactive button and link uses an explicit `type`, `min-height >= 40px` (`44px` on touch controls), and high-contrast `:focus-visible` outlines.
- **Dialogs**: Native `<dialog closedby="any">` with `commandfor`/`command` (with feature-detected fallbacks) on the public site, and `role="dialog" aria-modal="true" aria-labelledby` on dashboard modals.
- **Forms**: Explicit `<label htmlFor>` associations and semantic `autocomplete` / `inputmode` tokens on all authentication and tenant inputs.

## Do's and Don'ts

- **Do** include `integrity`, `crossorigin="anonymous"`, and `referrerpolicy="no-referrer"` on immutable third-party CDN stylesheets/scripts.
- **Do** declare explicit `width`/`height` on images and `fetchpriority="high"` on the hero LCP image.
- **Don't** inject inline `<script>` tags into public HTML pages (preserve strict `script-src 'self'` CSP).
- **Don't** omit `<label htmlFor>` or `aria-label` on icon-only buttons.
