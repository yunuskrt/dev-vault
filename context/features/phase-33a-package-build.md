# Phase 33a — Package Build

## Status

Completed

## Goals

`npm pack` makes one tarball with the CLI and the built app. Installed from that file into an empty folder, `devvault init`, `start` and `sync` work with nothing else from this project.

- **The CLI as JavaScript:** `scripts/build-cli.ts` bundles `src/cli/index.ts` with esbuild into `dist/cli.js`
  - `platform: 'node'`, `packages: 'external'`, so npm installs the dependencies and only our code is bundled
  - The `@/` imports resolve through `tsconfig.json`; `@/../package.json` is bundled
  - `server-only` is aliased to an empty module: without `--conditions=react-server` the real one throws
  - `__dirname` (used by `start-system.ts`) still points at `dist/`
  - esbuild becomes a direct `devDependency`
- **The command:** `bin/devvault.js`, the package's `bin` as `devvault`
  - Checks the Node version first and refuses below 22.12 in one line that names the version found and the one needed, exit code 1, before anything else loads (`commander` 15 needs `require` of ES modules, which 22.12 brings)
  - Then loads `dist/cli.js`
- **`package.json`:**
  - `bin: { "devvault": "bin/devvault.js" }`, `engines: { "node": ">=22.12" }`
  - `files`: `bin/`, `dist/`, the `.next` build without `.next/cache` and `.next/dev` (3 GB here), `public/` if it exists, `next.config.ts`, and whatever else `next start` reads. Nothing from `src/`, `e2e/`, `context/`, `scripts/` or any `.env*`
  - `prepack` builds the CLI and the app
  - Stays `private: true`: the name and publishing are phase 34
- **The app's folder:** `start-system.ts` finds the package's own folder by walking up from its file to the `package.json` named as ours, so it works from `src/cli` and from `dist/`
- **A missing build** from an installed copy names reinstalling DevVault, not `npm run build`; from a source checkout (a `src/app` folder next to `package.json`) it still names `npm run build`
- **The build holds no secrets:** `scripts/build-package.ts`, run by `prepack`, builds the app with every variable named in `.env.local` set to empty, as `@next/env` keeps a variable that is already set. Values are never printed
- **`npm run test:package`** in `scripts/test-package.ts`, with a time limit on every step:
  - `npm pack` into a temp folder
  - The file list: has `bin/devvault.js`, `dist/cli.js` and `.next/BUILD_ID`; has nothing from `.next/cache`, `.next/dev`, `src/`, `e2e/`, `context/` or `.env*`. Prints the packed and unpacked sizes
  - No value from `.env.local` appears in any packed file; a hit names the file, never the value
  - Lists the packed files that hold this project's absolute path, as a warning
  - Installs the tarball with `npm install --global --prefix <temp>/prefix --prefer-offline --no-audit --no-fund`
  - With `DEVVAULT_HOME=<temp>/home`, `DEVVAULT_PATH=` and a Git config with an empty `[credential] helper =`, runs the installed `devvault`: `--version`; `init <temp>/vault`; `start --no-open --port <free port>`, where `/api/ping` answers and `/` shows the dashboard, then Ctrl+C gives exit code 0 and frees the port; a note written into the vault, then `sync` against a local bare remote pushes it
  - The Node it uses can be set with `DEVVAULT_TEST_NODE`
- **Unit tests:** the Node version check, finding the package folder from `src/cli` and from `dist/`, and the missing-build message for both kinds of copy

## Open Questions

Defaults stand unless changed at load:

- Should `npm run verify` run `test:package`? Default: no, because it installs from the npm registry (cached, but the network may be needed) and takes minutes; it runs at `/feature test` for packaging changes, and in CI in phase 34
- What if packed files hold this project's absolute path, such as `/Users/<name>/…`? Default: a warning that lists them, because phase 34 publishes from a CI build where the path names no one
- A size limit for the package? Default: none, only the sizes printed and the forbidden files refused, because the right number isn't known until it is measured once

## Out of Scope

- Where an installed user puts `OPENAI_API_KEY`, and the messages that say `.env.local` or `npm run devvault -- init`: 33b
- The package name, license, publishing and CI: phase 34
- Next's `output: 'standalone'`: decided against at `/todo spec`

## Notes

- Depends on: 32a and 32b, for `start` and `sync`
- Decided at `/todo spec` on 2026-12-16: the CLI is bundled with esbuild, not run through `tsx`; the app ships as the `.next` build run by `next start`, not standalone
- Answers at load on 2026-12-17: `verify` doesn't run `test:package`; the absolute path is a warning; no size limit (all three defaults kept)
- Constraints:
  - `next.config.ts` is read by `next start`: check whether that needs `typescript` installed. If it does, rename it to `next.config.mjs` rather than make TypeScript a dependency
  - Building runs `next build`, which writes the `.next` that the user's `npm run start` uses; it never touches `.next/dev`, which their `npm run dev` uses
  - Never install into the real global folder: always `--prefix` in a temp folder
  - `DEVVAULT_HOME` and `DEVVAULT_PATH=` on every run of the installed command (`context/ai-interaction.md`)
- **Deviations recorded during implementation:**
  - `next.config.ts` sets `transpilePackages: ['shiki']`: Turbopack linked shiki from `.next/node_modules`, which npm doesn't pack. Chosen on 2026-12-17 over a smaller package that would break if shiki ever ran on the server
  - Measured on 2026-12-17 with Node 22.22.3: 17.4 MB packed, 93.4 MB unpacked, 2,461 files (11.6 MB and 47.6 MB before shiki was bundled)
  - The build clears every name from all of Next's `.env` files, not only `.env.local`: `.env` holds a key too
  - The secret scan skips values that the repository's own files hold, such as `DEVVAULT_PATH=~/devvault`, and values under 8 characters
  - `test:package` runs the build itself, then `npm pack --ignore-scripts --json`, so npm's output stays readable
  - `StartSystem` has `findApp()` in place of `appRoot` and `hasBuild`; the folder search is `src/cli/package-root.ts`
  - The Node check is `bin/node-version.js`, plain CommonJS, so the unit test can load it; ESLint allows `require` in `bin/` and ignores `dist/`
  - `.next/diagnostics`, `.next/types` and the trace files stay out of the package too
  - No `postinstall`: npm 11 holds install scripts back until the user approves them
  - `next start` reads `next.config.ts` without TypeScript installed, so it isn't renamed
  - `test:package` refuses to run on Windows for now
  - Found at test: the file-list rules and the secret search moved to `scripts/package-checks.ts`, tested in `src/lib/package-checks.test.ts` and proven with `npm run break`
  - Checked on Node 22.12.0 on 2026-12-17: `test:package` passes, with the same sizes; Node 20.18.0 gets the refusal
  - Found at review: `start` hides Next's log of the unset-vault error, which the setup screen answers (`src/cli/app-log.ts`); every other line shows
  - Found at review: a closed pipe, as with `| head`, no longer crashes a command (`ignoreClosedPipe` in `output.ts`)
- Verification:
  - `npm run test:package` passes with this Node, and once with Node 22.12 through `DEVVAULT_TEST_NODE` (`npx -p node@22.12.0` fetches it; ask first). Record both sizes here
  - Below 22.12, the refusal (with any older Node at hand, or the unit test)
  - Open the address the installed `start` printed with the Playwright browser on port 3100: the setup screen with an empty home, then the dashboard after `init`
  - The real vault's HEAD and status unchanged, `~/.devvault` not created
  - `npm run verify` passes
