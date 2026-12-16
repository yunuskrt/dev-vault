# Phase 29b — Keyboard, Focus and Contrast

## Status

Completed

## Goals

The keyboard reaches everything and every stop shows a ring, but the content is 21 Tab stops away, one toast leaves the focus behind the drawer, and some text is too faint.

- **A "Skip to content" link** as the first Tab stop on every dashboard page. Hidden until it has the focus; Enter moves the focus to `main` (`focusMain`). Today the page content comes after about 21 sidebar stops
- **The focus follows Open.** After **Open** in the "Created" toast (`useItemCreate.ts`, `openCreated`), the focus moves into the drawer, as when a card opens it. Today it stays behind the drawer, so Tab moves through the hidden page
- **Contrast of at least 4.5:1** for normal text, measured on a build on 2026-12-16:
  - Dark: the sidebar's "Last commit … ago", 4.25:1
  - Light: **New Collection** (2.0:1), "1 uncommitted" (2.05:1), "Last commit … ago" (2.66:1), the sidebar counts (4.35:1)
- **Scrollbars and form controls follow the theme:** `color-scheme` is `dark` with the `dark` class and `light` without it. Today it is `normal`, so the dark theme gets light scrollbars
- **Open in editor** in the vault issues list goes through `callAction` (`VaultIssuesDialog.tsx`), as in `ConflictRow`, so a lost server gives a toast instead of a failure
- No unit tests: the changes are in components and CSS (`context/coding-standards.md` § Testing)

## Out of Scope

- Touch targets, the 320px drawer, toasts and the tablet sidebar: phase 29a
- The colours of the six code themes (37b). In light mode the default theme's grey tokens reach 3.48:1; the user picks the theme
- A light theme switch: light mode stays reachable only by removing the `dark` class

## Notes

- Depends on: 29a
- From the known gaps: the focus after **Open**, and **Open in editor** without `callAction`
- Checked on 2026-12-16 with no change needed:
  - Every control has a name; Pin and Favorite give `aria-pressed`; the sidebar marks the open page with `aria-current="page"`
  - Every Tab stop on a list page shows a focus ring
  - The drawer's text is 14px, its details 12px; the editor's size is a setting (37a)
  - A card's Copy button sits beside its tags and date, not over them
- Constraints:
  - Colours come from the theme tokens in `src/app/globals.css`. Change a token only where every use of it gets better, or the fix moves the problem elsewhere
  - The skip link must not show in screenshots or for the mouse until it has the focus
- **Deviations recorded during implementation:**
  - The focus after **Open**: sonner refocuses the element focused before the toast once the toast leaves, after the drawer took the focus. **Open** now blurs itself first, so sonner refocuses at once and the drawer's own focus comes last (`useItemCreate.ts`). The drawer is unchanged
  - Contrast through two new tokens, `--primary-text` and `--warning-text`: darker in light mode, the same as `--primary` and amber-500 in dark. `--primary` itself stays, as the New Item button's dark text sits on it
  - Light `--muted-foreground` from 0.556 to 0.5: the counts failed on the open page's grey row (4.35), and every use of the token is text on a light background
  - "Last commit … ago" drops its 70% opacity, rather than a new colour
  - Also fixed, same cause: the Git panel's green "Synced" (about 2.4:1 in light, by calculation), and amber text in the sidebar's issue row and the editor settings (about 2:1 in light)
  - **New Collection** in the dark theme: its text was primary at 90%, brightening to 100% on hover; now always 100%, as `--primary-text` has one shade
  - The skip link points at `#main-content`, a new id on `main`, so it also works before the page is interactive; once it is, a click focuses `main` without a hash in the URL
- Verification, on a throwaway vault on port 3100 (New Item writes):
  - Tab from a fresh page: the first stop is the skip link, Enter puts the focus in `main`, the next Tab is the first control of the page
  - Create an item, press **Open** in the toast with the keyboard: the focus is inside the drawer, and Tab stays in it
  - Contrast measured again in dark and light mode, on the dashboard, a list and the drawer: every text at 4.5:1 or more, large text at 3:1
  - The scrollbars are dark in the dark theme
  - **Open in editor** with the server stopped: a toast
  - 375px and 1280px, no console errors
  - `npm run check` passes
