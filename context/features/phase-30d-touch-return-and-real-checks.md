# Phase 30d — Touch, Return and Real Checks

## Status

Completed

## Goals

The last gaps. Some can be tests; the rest need a real window, a real Safari or the real model, so they get one short guide and are run once.

- **Touch tests** in a second Playwright project, 375px wide with touch:
  - Every control on the dashboard, a list, the drawer and the New Item form is at least 44px high
  - Nothing is wider than the screen, also at 320px
  - A toast doesn't cover the drawer's Commit button
- **Focus tests** at 1280px:
  - The skip link is the first stop and leads to the page's content
  - **Open** in the "Created" toast puts the focus in the drawer
- **Refresh on return tests,** with sent focus events: a file changed on disk shows up, the scroll position and the drawer stay, and nothing refreshes while a form has unsaved text
- **`context/docs/real-checks-manual-testing.md`,** a guide for what a test can't do, each step with what should happen:
  - Switch to another program and back, change a file meanwhile; then the same after the browser's own file chooser
  - Safari on the Mac, at `http://localhost:3100`: create, edit, search, upload, keyboard
  - Safari on an iPhone in Xcode's Simulator: touch sizes, toasts, the drawer, the focus in a form
  - An Android phone by cable, if there is one: `adb reverse tcp:3100 tcp:3100`
- **The real model, once, by hand.** Ask the user before the first call. Made-up items only, at most 15 clicks:
  - Suggest tags, Summarize, Explain, Optimize and Ask, once each on a short item. What a good answer has is written down before the call
  - Optimize on a prompt of close to 20,000 characters: does it finish within the 60 seconds, and how long does it take
  - The results go into `context/docs/ai-notes.md`: the times, and what was good or poor

## Open Questions

Loaded on 2026-12-16. The first default was confirmed by the user, the second stands:

- What if the long prompt doesn't finish in time? Default: lower the prompt limit for Optimize to what fits, because a longer wait helps nobody. The measured time is shown to the user first
- Who runs the guide? Default: Claude does what it can on this Mac and the user does the rest. Each step says who ran it

## Out of Scope

- WebKit and Firefox in the automatic tests: Chromium only, chosen on 2026-12-16
- Better AI instructions. A poor answer is recorded, and changing the instructions is a fix of its own

## Notes

- Depends on: 30a. Best last, so the guide runs on the finished app
- Answered by the user on 2026-12-16, at `/todo spec`: the real model is tried once by hand, never in the automatic tests
- **Why returning can't be a full test:** in Playwright every page behaves as if it has the focus, so a real window switch never reaches it
- **Why a phone can't just open the app:** the app answers only on this computer (`src/proxy.ts`, and `-H 127.0.0.1`). The Simulator shares the Mac's `localhost`, and `adb reverse` gives an Android phone one. A real iPhone has no such way, so it stays unchecked, and that is said
- Constraints:
  - The key comes from `.env.local`, read by the app itself. Never print it
  - Cost: about $0.10 for a million tokens in and $0.50 out (`ai-notes.md` § Cost and length), so the whole list should stay under a few cents
  - Xcode and its iOS 27.1 Simulator are already on this Mac, so nothing has to be downloaded
- Verification, on a throwaway vault on port 3100:
  - `npm run test:e2e` and `npm run check` pass
  - The guide has a result for every step, or the reason it wasn't run
  - `~/devvault` is unchanged
- **Deviations recorded during implementation:**
  - Fixed in the app, found by the real check in iPhone Safari: **Write** and **Preview** in the note form were 25px high on touch, and **Open** in the "Created" toast 24px. Both are 44px now. The user chose on 2026-12-16 to fix the toast here too
  - The touch tests open the forms of a snippet, a note and an image, as a snippet's form has no tabs
  - The toast test also runs at 1280px, where another rule keeps the toast off Commit
  - `npm run test:e2e:slow` names its project, or the touch tests would run in it too
  - The simulated iPhone 17 runs iOS 27.0: on this Mac, 27.1 only offers the iPhone Duo
  - The real window switch ran in Playwright's Chromium started by macOS, without Playwright, so that the focus was real
  - The long prompt fits: 27 and 31 seconds for 19,831 characters. The limit of Optimize stays
  - Nine clicks on the real model, not seven: the first long prompt was too repetitive, and the model shortened it
  - Fixed in the app after the review, as the touch tests never opened a menu or a select: select options were 28px high on touch, **Edit** and **Delete** in a collection's menu 32px, and the touch area of the switch in Settings 32px. All are at least 44px now, with a test for each, measured in Chromium only
  - Steps 1.2, 2.1–2.6 and 3.4–3.6 of the guide weren't run: the user chose on 2026-12-16 to record them so
