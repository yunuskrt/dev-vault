# Phase 15 — Lint & Format

## Status

Completed

## Goals

- Install as dev dependencies: `eslint@^9`, `eslint-config-next` at the exact `next` version (16.2.12), `eslint-config-prettier`, `prettier`, `prettier-plugin-tailwindcss`
- `eslint.config.mjs`, flat config:
  - `eslint-config-next/core-web-vitals`, `eslint-config-next/typescript`, then `eslint-config-prettier/flat` last
  - `@typescript-eslint/no-empty-object-type` allows the name `Props` only, so the empty `Props` type of the component template passes
  - `@typescript-eslint/no-unused-vars` is an error and ignores names starting with `_`
  - `react/no-multi-comp` is an error, off in `src/components/ui/`
  - Ignores `.next/`, `out/`, `build/`, `next-env.d.ts`
- `.prettierrc.json`: `semi: false`, `singleQuote: true`, `printWidth: 80`, and the Tailwind plugin with `tailwindStylesheet: ./src/app/globals.css` and `tailwindFunctions: ["cn", "cva"]`
- `.prettierignore`: `*.md`, `src/components/ui/`, `.claude/`, `.next/`, `next-env.d.ts`, `package-lock.json`
- Scripts in `package.json`:
  - `lint`: `eslint . --max-warnings 0`
  - `lint:fix`: `eslint . --fix`
  - `format`: `prettier --write .`
  - `format:check`: `prettier --check .`
  - `check`: typecheck, lint, format check, tests, build, in that order
- Fix the one real finding: `src/app/page.tsx` calls `Date.now()` during render (`react-hooks/purity`). Drop it and call the data functions without `now`; they already default to the current time
- Run `npm run format` once over the project, about 63 files. No hand edits in those files beyond the fix above
- Update the docs: the commands in `CLAUDE.md` and `README.md`, and the `npm run check` line in `context/ai-interaction.md`

## Open Questions

Defaults stand unless changed at load:

- ESLint 9 or 10? Default: 9, because the React, accessibility and import plugins inside `eslint-config-next` don't declare support for 10 yet. Version 9 no longer gets updates, but it only runs on the developer's machine. Version 10 crashed until the React version was pinned in the config, and needs forced installs
- Format the shadcn files in `src/components/ui/`? Default: no, because leaving them as generated keeps later shadcn updates easy to compare. They are still linted
- Format Markdown? Default: no, because the specs and context files are laid out by hand
- Run the checks on every commit with a Git hook? Default: no, because `/feature complete` already runs `npm run check` before committing

## Out of Scope

- Lint rules for `@/` imports (32 relative imports in 18 files) and comment length (527 lines in 83 files): they would fail today, so phase 17 adds them with the cleanup
- Package upgrades and `npm audit` findings: phase 16
- Running the checks in CI: phase 34

## Notes

- Depends on: none
- Constraints: the component template wins over the linter. The empty `Props` type and the `React` import stay (`context/coding-standards.md` § Component and Page Structure)
- Tried on a scratch copy on 2026-12-14 with this config: one lint error left (the `Date.now()` above), 63 files reformatted, typecheck and build pass; all 536 tests passed after formatting `src/`
- Width 80 was measured against 90 and 100 and changes the least code
- Verification:
  - `npm run check` passes, with lint and format check in its output
  - Prove each gate fails: a temporary component with an unused import, an `any`, a formatting slip and a second component must fail `lint` or `format:check`. Delete it after
  - A component with an empty `Props` type passes `lint`
  - Open `/`, `/items/snippet`, `/collections` and `/favorites` at 1280px and 375px: they look the same as before, since the plugin reorders Tailwind classes, and the console has no errors
  - On `/`, "Updated" times on items and collections are still right after the `Date.now()` change
  - Nothing here writes to a vault, so the running dev server is fine for reading
- **Deviations recorded during implementation**:
  - 64 files reformatted instead of about 63, `.mcp.json` and the root config files among them
  - The lint rules also cover `.mts`, so `vitest.config.mts` follows them too
  - Installing ESLint moved the indirect dev dependency `js-yaml` from 4.3.1 to 4.3.3; no other installed version changed
  - Added check: the HTML of six pages was saved before and after. Only the order of the class names differs
