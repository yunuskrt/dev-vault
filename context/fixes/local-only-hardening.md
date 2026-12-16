# Fix — Local-Only Hardening

## Status

Completed

## Goals

DevVault runs on the user's own computer and trusts what reaches it. The scan after phase 29 found four places where that trust goes too far.

- **Open in editor shows a file, never runs one** (`src/lib/vault/open-external.ts`). Today it hands any vault path to the OS opener:
  - On macOS `open x.command` runs the script in Terminal, and a synced file of that name can appear in the conflict list
  - A symlink inside the vault can point outside it: `resolveInVault` checks the path as text only. The real path is checked against the vault too
  - Paths in `.git/` are refused
  - On Windows a name holding `&` reaches `cmd /c start` unquoted and may run a command (read in the code, not tried: medium confidence). Such names are refused
- **Only the user's own computer is served.** The same-origin check (`src/lib/same-origin.ts`) compares `Origin` with `Host`, so a page that rebinds its domain to 127.0.0.1 passes it and can spend the user's OpenAI credit through the AI routes. Server Actions, `openInEditor` among them, compare the same two headers in Next.js. Requests whose host isn't `localhost`, `127.0.0.1` or `[::1]` are refused, for pages, routes and actions alike
- **A vault config that isn't an object is reported** (`src/lib/vault/config.ts:83`). Today `[]` or a string in `.devvault/config.json` is spread into the defaults and accepted silently. It gives "not a valid vault config", as other bad values do
- **An AI request too large to be real is refused before it is read** (`src/lib/ai/route.ts:26`). Today `request.json()` parses the whole body before Zod's limits apply. A body larger than the cap gives the `TOO_LONG` answer, unread
- Unit tests for each: `open-external.test.ts`, `same-origin.test.ts`, `config.test.ts`, and the AI route's body check

## Open Questions

- **How Open in editor avoids running a file.** Default: refuse the types an opener runs (`.command`, `.app`, `.terminal`, `.sh`, `.exe`, `.bat`, `.cmd`, `.ps1`, `.vbs`, `.msi`, `.jar`, `.scpt`, `.desktop`, and folders), because every other file opens as today. The other way, always opening a text editor (`open -t` on macOS), runs nothing at all, but shows an image or a PDF as text
- **Where the host check lives.** Default: `src/proxy.ts`, Next.js 16's place for code that runs before every request (check `node_modules/next/dist/docs/` first), because one check then covers pages, routes and Server Actions
- **Opening the app from another device.** `next start` and `next dev` listen on every network interface, so the LAN reaches the app today; the host check stops a browser there, but not a client that sends `Host: localhost`. Default: also bind `npm run dev` and `npm run start` to `127.0.0.1` (`-H`), because the app is for this computer only. `devvault start` (phase 32) does the same
- **The body cap.** Default: 4 MB, because the largest field allowed is 1,000,000 characters and UTF-8 needs up to 4 bytes for one

## Notes

- Open questions answered on 2026-12-16, all with their defaults
- From the scan after phase 29, on 2026-12-16 (`code-scanner`); checked against the code before writing this. Kept as one fix of its own, after `context/features/refactor-after-29.md`
- `open-external.ts` already runs no shell and checks `resolveInVault` (`context/docs/code-notes.md` § Opening a file). Keep the command written out in each `case`, or Turbopack traces the whole project
- The AI routes answer 200 even for a failure, as a browser logs any other status (`src/lib/ai/route.ts`); the body check keeps that
- Changing the dev script changes the user's own dev server once restarted: `http://localhost:3000` keeps working
- **Deviations recorded during implementation:**
  - The proxy skips `/api/items/upload`, which checks its host itself: for each path it runs on, Next.js buffers the body and cuts it at 10 MB, and an upload may be 25 MB
  - `X-Forwarded-Host` is checked as well as `Host`: Next.js reads it first, and a page may set it
  - Open in editor refuses more than the list in the spec: Windows script types (`.js`, `.jse`, `.vbe`, `.wsf`, `.wsh`, `.hta`, `.scr`, `.pif`, `.cpl`, `.msc`, `.com`), shortcuts (`.lnk`, `.url`, `.fileloc`), `.tool`, `.scptd`, `.run`, `.appimage`, and outside Windows any file with an execute bit. `open` runs an executable whatever its name, and `start` runs a `.js`. So a `.js` file no longer opens from the issues list on any system
  - On Windows `^` and `%` are refused as well as `&`: `cmd` reads them inside a name too
  - From the review: `;`, `,` and `=` are refused on Windows too, as `cmd` can split a name there, and `.py`, `.pyw`, `.pyz`, `.pyc`, `.reg` and `.inetloc` join the refused types. So a `.py` file no longer opens on any system
  - A config of `null` or a number is reported too, not only `[]` or a string: none of them is an object
  - A bad config is reported when something is saved, not on the setup screen: pages never read the config, broken JSON included. The save is refused and nothing is written
  - The 4 MB cap is explained as 3 bytes a character, not 4: Zod counts UTF-16 units, and none takes more than 3 bytes in UTF-8. The cap is the same
  - A body over the cap is never parsed, but it isn't fully unread: the proxy makes Next.js hold up to 10 MB of it in memory before the route runs
  - The upload tests now send a `Host` header, as every real request does; the route refuses a request without one
  - The host tests are `proxy.test.ts` and `local-host.test.ts`; `same-origin.test.ts` is unchanged
- Verification, on a throwaway vault on port 3100:
  - Open in editor on a `.md` file opens it; on a `.command` file in a conflict, and through a symlink to a file outside the vault, it gives a message and runs nothing
  - A request with `Host: evil.example` gets refused for a page, an AI route and a Server Action; the app at `http://localhost:3100` and `http://127.0.0.1:3100` works
  - `.devvault/config.json` holding `[]`: the setup screen says the config is invalid
  - An AI request over the cap gives the too-long message
  - 375px and 1280px, no console errors
  - `npm run check` passes
