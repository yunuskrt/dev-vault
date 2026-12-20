# Phase 43a — Screenshots and Parts

## Status

Completed

## Goals

Real screenshots of the app, made by a script that anyone can run again, and the site's shared parts: code with a copy button, a terminal and a framed screenshot. Phase 43b builds the landing page from them. Plan: `context/website-overview.md`.

1. **Screenshot runner**
   - `playwright.shots.config.ts` at the root, with `testDir: 'site-shots'`, Chromium only, one worker, viewport 1280×800, `deviceScaleFactor: 2`, dark (the app's default)
   - `site-shots/landing.shots.ts` uses `test` from `e2e/fixtures.ts`, so each shot has a seeded throwaway vault, a temp `DEVVAULT_HOME`, the built app and the console-error guard
   - `npm run site:screenshots` builds the app, then runs it. `npm run test:e2e` never picks it up (`testDir: 'e2e'`)
   - Writes PNGs to `site/src/assets/screenshots/`, replacing the old ones only when a shot succeeds
2. **The shots**, each named for where 43b uses it:
   - `dashboard.png`: the dashboard with pinned items and collections
   - `ai-suggestions.png`: the drawer of "useDebounce hook" with suggested tags and a summary
   - `ai-explain.png`: the explanation of the same snippet
   - `ai-optimize.png`: "Code review assistant" with the optimized version beside the original
   - `git-changes.png`: the sidebar's Git panel with uncommitted changes and **Commit**
   - `git-conflict.png`: the **Resolve conflicts** dialog, keep mine or theirs, set up as in `e2e/conflicts.spec.ts`
   - `palette.png`: the command palette with a search
   - `vaults.png`: **Settings** with two vaults in the list
3. **Real AI answers, only when asked**
   - The three AI shots run only when `OPENAI_API_KEY` is set in the shell. The fixture passes it to the app on purpose, as `e2e/support/environment.ts` drops every `OPENAI_` variable
   - Without a key, they are skipped with `Set OPENAI_API_KEY to take the AI shots.`, and their old images stay
   - The key is never printed, logged or written
4. **Parts in `site/src/components/`**
   - `code/CopyButton.tsx` (client): copies a text, then shows a check and "Copied" for 2 seconds, announced through `aria-live`. If the clipboard refuses, "Couldn't copy" instead
   - `code/CodeBlock.tsx`: a code block with an optional language label and the copy button; `isShell` adds a `$` that isn't copied or read aloud. Replaces `CodeLine.tsx`, and the home placeholder uses it
   - `showcase/Terminal.tsx`: a static terminal window with a title, commands and their output, and a copy button for each command
   - `showcase/Screenshot.tsx`: a framed `next/image` from a static import, with alt text, a caption, the app's border and radius, and `priority` only for the hero
5. **Docs**
   - `CONTRIBUTING.md`: how to take the screenshots again, and that the AI shots call OpenAI with your key
   - `context/website-overview.md`: the runner, the parts and where the images live

## Open Questions

Defaults stand unless changed at load:

- Image format? Default: PNG at twice the size, because Playwright writes only PNG and JPEG, and JPEG blurs text. About 3–5 MB in all, loaded lazily except the hero
- Refresh the README's `.github/assets/dashboard.png` from the same run? Default: no, Phase 45 does it with the other links
- Where do the images live? Default: `site/src/assets/screenshots/` with static imports, because then `next/image` gets their size and adds `/dev-vault` itself. A `public/` path would need the base path written out

## Out of Scope

- The landing page sections: Phase 43b
- Docs pages: Phase 44
- Any motion in the terminal or the MCP panel: they are static (decided 2026-12-20)

## Notes

- Depends on: Phase 42
- Decided 2026-12-20: the AI shots use real OpenAI answers, once, with the user's key, only when the user runs the script or agrees to a run
- Constraints:
  - Shots run on throwaway vaults only. Compare the real vault's HEAD and status before and after
  - Ask before any run that calls OpenAI. The key comes from the shell; never print it or a `.env` value
  - The runner is root tooling: it may import `e2e/` and `scripts/`. `site/` still imports nothing from the app
  - Every run has a time limit, and each wait fails with a message
- Verification:
  - `npm run site:screenshots` without a key: five shots written, three skipped with the message
  - With a key, once approved: all eight. Open each PNG and check it shows what its name says, with no test text such as "fake" in it
  - Real vault HEAD and status unchanged
  - In the site: `CodeBlock` copies with a click and with the keyboard, says "Copied", and doesn't copy the `$`. 375px with touch, 1280px, console clean
  - `npm run verify` passes, the app and the website

- Deviations recorded during implementation:
  - Images are kept in memory and written in the `shoot` fixture's teardown, only once the shot passed with a clean console
  - The vaults shot sets `HOME` to the temp folder, so the list reads `~/vault` and `~/work`; Git keeps its own config
  - Added `site/src/types/images.d.ts`: without it, an image import fails the typecheck, which runs before the build writes `next-env.d.ts`
  - The placeholder home shows `dashboard.png` through `Screenshot`, so the part is checked now; 43b replaces the page
  - `Screenshot` uses `preload` and `fetchPriority="high"` for the hero: Next 16 deprecates `priority`
