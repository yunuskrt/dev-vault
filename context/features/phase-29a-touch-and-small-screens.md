# Phase 29a — Touch and Small Screens

## Status

Completed

## Goals

On a phone the app works, but many controls are too small for a finger, one button falls off the drawer at 320px, a toast covers the Commit button and the tablet layout cuts card titles short.

- **44px touch targets.** Where the pointer is a finger (`pointer: coarse`), every control is at least 44px high, and icon buttons 44px wide. With a mouse nothing changes. Measured on a build at 375px with touch, 2026-12-16:
  - Item cards: Pin, Favorite and Copy, 22px
  - Collection cards: the actions menu, 24px
  - List toolbar: the view toggle (38×28), the sort (28), **New <Type>** (28)
  - Phone header: **Open navigation**, 28px
  - Drawer: Copy, Favorite, Pin, Edit and Delete (28), the code block's Copy (22), Close (28), Commit (32), and the collection link in the header (16px high)
  - Dialogs: Close and Back (28), an import row's Remove (28), a collection chip's Remove (32)
  - Sidebar: **New Item** and **New Collection** (32), and the Git panel's commit link (20px high)
- **The drawer's action row fits at 320px.** Today Delete is cut off at the right edge. Nothing in the drawer may be wider than the screen
- **The phone header shows the sidebar's logo:** the `Boxes` icon in the primary chip, not the plain `Vault` icon (`DashboardShell.tsx`)
- **Toasts never cover the drawer's Commit button.** Below the `sm` breakpoint toasts appear at the top. On wider screens they stay at the bottom right, raised above the drawer's footer while the drawer is open
- **Tablets start with the icon rail.** From 768 to 1023px the sidebar starts collapsed to `w-16`; its toggle still opens it. From 1024px it starts full, as today. The page doesn't jump on load: the first paint already has the right width
- **Card titles fit at 768px** once the rail is in place. Check the item and collection cards; a title cut short to a few letters ("Saved slowly …") is a failure
- No unit tests, unless the toast position or the starting sidebar width ends up in a function of its own (`context/coding-standards.md` § Testing)

## Open Questions

Defaults stand unless changed at load:

- Where the 44px comes from. Default: `pointer-coarse:` sizes in the shared `Button` sizes (`src/components/ui/button.tsx`), so every button gets them at once, plus `TOUCH_SIZE` for the few that aren't a `Button`, because one place covers the most controls and keeps the mouse sizes as they are
- The drawer's action row at 320px. Default: the buttons keep their labels and the row wraps to a second line, because icon-only buttons would need names to stay clear

## Out of Scope

- Keyboard, focus and contrast: phase 29b
- A light theme switch: the app is dark; light mode is only kept working (29b)

## Notes

- Answered by the user on 2026-12-16, at `/todo spec`:
  - Touch targets: 44px on touch, a mouse keeps today's sizes
  - Toasts: at the top on phones, at the bottom right above the drawer's footer on wider screens
  - Tablets: the sidebar starts as the rail from 768 to 1023px
- From the known gaps: the mobile logo, the toast over Commit, the small dialog buttons. The drawer's collection link (16px) was found during the collection-link fix
- Checked on 2026-12-16 with no change needed: the page never scrolls sideways at 320, 375, 768 or 1280px, and there is no second scrollbar after scrolling a list, also with `MainArea` not `relative`
- Constraints:
  - The sidebar's collapsed state lives in `DashboardShell` (`useState(false)`). The server doesn't know the width, so the starting rail needs CSS or a value known before the first paint, not an effect that changes it after
  - A taller card on touch must not change its fixed size with a mouse (05 Item Cards)
  - `TOUCH_SIZE` is `pointer-coarse:h-11 pointer-coarse:px-4` (`src/lib/touch.ts`)
  - The toaster is shadcn's (`src/components/ui/sonner.tsx`, sonner 2). Check sonner's own options for position and offset before adding code
- **Deviations recorded during implementation:**
  - More controls than the measured list got 44px on touch: the sidebar rows (36px), section headers (28px), home link (36px) and **View all collections**, and every text field (32px). The goal says every control
  - A new `TOUCH_ICON` in `src/lib/touch.ts` for the small icon buttons that aren't a `Button` (Flag, Copy, the collection menu): `TOUCH_SIZE` adds `px-4` and no width, so an icon button came out wide and short
  - Every `Button` size also gets a 44px minimum width on touch, so icon-only Edit and Delete (36px wide below `sm`) reach 44px
  - The tablet rail: the shell always renders two desktop sidebars, one shown from 768 to 1023px and one from 1024px; CSS hides the other. Until the user presses the toggle, `collapsed` is `null`: the first is the rail, the second full. After a toggle both follow the choice. A single sidebar after the first toggle lost the toggle's focus, found at `/feature test`. All 8 files reading `collapsed` stay as they were
  - Toasts: sonner has no position per width, and its own phone layout starts below 600px. A new `src/hooks/useMediaQuery.ts` puts them at the top below `sm`; one unlayered CSS rule in `globals.css` raises them by 6rem while the drawer is open
  - Card titles at 768px needed no card change: with the rail they fit. A long one is cut by a few pixels, as at 1280px today
  - No unit test: the toast position and the sidebar's start stayed in components and CSS
- Verification, on a throwaway vault on port 3100 (the drawer's buttons write):
  - 320px and 375px with touch (CDP `Emulation.setTouchEmulationEnabled`): measure every control listed above; none under 44px. The drawer at 320px: nothing past the right edge
  - 1280px with a mouse: every size as before, cards the same height
  - 768px and 1024px: the rail and the full sidebar, no jump on load, the toggle works, card titles readable
  - A toast while the drawer is open, at 375px and 1280px: the Commit button stays clear
  - Light mode, keyboard only, no console errors
  - `npm run check` passes
