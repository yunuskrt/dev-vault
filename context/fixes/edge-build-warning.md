# Fix — Edge Build Warning

## Status

Completed

## Goals

`next build` no longer warns about `src/instrumentation.ts`, and what that file does stays the same. Found on 2026-12-18. The warning has been in every build since 33b (`ac726b0`), and 0.1.0 to 0.2.0 were built with it.

- **The Node-only code moves into a file of its own** (in `src/lib/`), which `register` loads only in the Node runtime, as Next's docs show (`node_modules/next/dist/docs/app/api-reference/file-conventions/instrumentation.md` § Specifying the runtime). Next builds `instrumentation.ts` for the Edge runtime too, and there it warns about `process.getBuiltinModule` at line 9, although that code never runs there
- **Nothing else changes:**
  - The server still reads `~/.devvault/.env` once as it starts, before a request reads `OPENAI_API_KEY`
  - Its warning still shows when the file can't be read
  - `npm run dev` still keeps those values when it reloads an edited `.env.local`
- **Proof:** the output of `next build` has no "Edge Runtime" warning and no "Ecmascript file had an error"

## Open Questions

Defaults stand unless changed at load:

- **Does it go out on its own?** Default: no, with 0.3.0 at the end of Phase 40, as users see no change
- **Does it get a line in `CHANGELOG.md`?** Default: no, for the same reason

## Out of Scope

- Other build output, such as the list of routes
- Changing how `~/.devvault/.env` is read: `src/lib/vault/settings-env.ts` stays as it is

## Notes

- Spec written at /feature load on 2026-12-18, from the user's description
- Depends on: 0.2.0 on `main`
- Constraints:
  - One-line comments of at most 75 characters. The reason for the split can point to the Next docs
  - No new dependency
- Verification:
  - `npm run build`, and search its output for the warning
  - `npm run test:package`: the installed app still reads `DEVVAULT_PATH` and the key from `~/.devvault/.env`
  - The reload in `npm run dev`, checked in a temporary copy of the project on port 3100, with `DEVVAULT_HOME` in a temp folder. Never the user's dev server on port 3000, and never `~/.devvault`
  - `npm run verify`
- Result on 2026-12-18: no build shows the warning any more. In a copy of the project, an edit to `.env.local` kept the settings from the temp folder, and with `keepOnReload` turned off it lost them. `npm run test:package` and `npm run verify` passed
- Not checked again: the warning when `~/.devvault/.env` can't be read, as its code didn't change
