# Phase 42 — Site Foundation

## Status

Completed

## Goals

The empty shell of the website in `site/`: it builds to static HTML with the app's look, has a header, a footer and three placeholder pages, is checked by `npm run verify`, and has a deploy workflow that runs only by hand. Plan: `context/website-overview.md`.

1. **The app's tools skip `site/`**
   - `tsconfig.json`: `"site"` in `exclude`
   - `eslint.config.mjs`: `'site/**'` in `globalIgnores`
   - `.prettierignore`: `site/`
   - `scripts/fingerprint.ts`: `isWithoutChecks` also skips `site/`, so a site change doesn't re-run the app's end-to-end tests
   - `npm run check` at the root behaves as before, and `npm pack --dry-run` lists no `site/` file
2. **`site/` project files**
   - `site/package.json`: `"name": "devvault-site"`, `"private": true`, the same `next`, `react`, `react-dom`, Tailwind 4, TypeScript, ESLint and Prettier versions as the root, its own `package-lock.json`
   - Scripts: `dev` (`next dev -H 127.0.0.1 -p 3200`), `build`, `preview`, `typecheck`, `lint`, `format`, `format:check`, `check` (typecheck, lint, format check, build)
   - `site/next.config.ts`: `output: 'export'`, `basePath: '/dev-vault'`, `trailingSlash: true`, `images: { unoptimized: true }`, `turbopack.root` set to `site/`, and `experimental.agentUpgrade: false` as at the root
   - `site/tsconfig.json` with `@/*` → `site/src/*`; `site/postcss.config.mjs`
   - `site/eslint.config.mjs`: the root's rules (template, `react/no-multi-comp`, `@/` imports, short comments from `../eslint-rules/short-comments.mjs`), `src/components/ui/` exempt as at the root
   - `site/.prettierrc.json` like the root's, with `tailwindStylesheet` pointing at the site's CSS
   - `site/.gitignore`: `node_modules/`, `.next/`, `out/`, `next-env.d.ts`, `*.tsbuildinfo`
3. **The app's look**
   - `site/src/app/globals.css`: Tailwind 4, `tw-animate-css`, `@theme inline`, and the app's `.dark` tokens and radius steps from `src/app/globals.css`, with one comment naming the source. Dark only: no light set
   - Geist and Geist Mono through `next/font/google`, as in `src/lib/fonts.ts`; `<html>` has `dark` and the font classes
   - `site/src/lib/utils.ts` (`cn`), and the app's `button.tsx`, `badge.tsx` and `card.tsx` copied unchanged into `site/src/components/ui/`
   - `site/src/app/icon.svg`: the app's mark, lucide `Boxes` on a primary green rounded square, replacing the default favicon
4. **Layout**
   - `site/src/app/layout.tsx`: metadata with a title template (`%s · DevVault`), the description from the root `package.json`, a skip link to `#main`, then header, `<main id="main">` and footer
   - `SiteHeader`: the mark and "DevVault" linking home, then **Docs** and a GitHub icon link with an accessible name. One row at 375px, no menu; sticky with the card background and a bottom border
   - `SiteFooter`: MIT license, GitHub, npm and changelog links, and "Runs on your computer. No account."
   - Every link and button meets 44px under `pointer: coarse`, as the app's do
5. **Placeholder pages**, filled by phases 43 and 44
   - `/`: the name, the one-line pitch, the install command in a code block, a link to the docs
   - `/docs/`: a heading and a line that the guide is coming
   - `not-found.tsx`: "Page not found", with links home and to the docs. The export writes it as `404.html`, which GitHub Pages serves
6. **Preview of the real export:** `site/scripts/preview.ts` serves `site/out` under `/dev-vault/` on `127.0.0.1:3201` with Node's `http` module, and answers an unknown path with `404.html`. No new dependency. It needs `npm run build` first, and says so when `out/` is missing
7. **`npm run verify` checks the site too**
   - After the app's checks, `scripts/verify.ts` runs `npm run check` in `site/` with its own fingerprint, skipped when `site/` hasn't changed since it passed
   - Without `site/node_modules`, it stops with `Run npm ci in site/ first.`
   - The two results are saved apart, so a change on one side doesn't re-run the other
8. **Deploy workflow:** `.github/workflows/site.yml`
   - `check` job: on a pull request or a push to `main` that changes `site/**` or the workflow, Ubuntu only. Runs `npm ci` and `npm run check` in `site/`
   - `deploy` job: only on `workflow_dispatch`. Builds, uploads `site/out` with `actions/upload-pages-artifact`, and deploys with `actions/deploy-pages`, in the `github-pages` environment
   - Permissions: `contents: read` for the workflow; `pages: write` and `id-token: write` only on `deploy`. Pinned to the latest major of each action at build time, as `ci.yml` does
9. **Docs**
   - `CONTRIBUTING.md`: a short "Website" section with the commands (`npm ci`, `npm run dev`, `build`, `preview` in `site/`), the two ports, and that verify checks it
   - `context/website-overview.md`: update anything the build changed

## Open Questions

Defaults stand unless changed at load:

- Copy the app's shadcn files or fetch them with the shadcn CLI? Default: copy `button`, `badge` and `card` from `src/components/ui/`, because they then match the app exactly and need no network
- Should the root `npm run verify` run the site's checks? Default: yes, with its own fingerprint, because the workflow commits only after verify passes, and a site change must not re-run the app's end-to-end tests
- Should the header have a menu for small screens? Default: no, because two links fit in one row at 375px. Phase 43 can add section links if it needs them

## Out of Scope

- Landing page sections and screenshots: Phase 43
- Docs pages, their sidebar and copy buttons: Phase 44
- Open Graph image, sitemap, README and `package.json` links to the site, turning on Pages, the first deploy and release 0.4.0: Phase 45
- A light theme, analytics and a custom domain: never in this part (`context/website-overview.md` § Out of scope)

## Notes

- Depends on: none
- Constraints:
  - `site/` never imports from the app's `src/`. What it shares, it copies
  - `coding-standards.md` applies inside `site/`: the component template, one component per file, `@/` imports, one-line comments, no inline styles
  - The site's dev server uses port 3200 and its preview 3201. Never touch the user's server on 3000; 3100 stays for a throwaway app
  - Nothing in this phase reads, writes or needs a vault
  - Never name the reference projects in `site/`
- Verification:
  - `npm run check` in `site/` passes, and `site/out/` holds `index.html`, `docs/index.html` and `404.html`
  - `npm run preview` in `site/`, then in the browser at `http://127.0.0.1:3201/dev-vault/`:
    - Home, Docs and an unknown path (the 404 page)
    - Links keep `/dev-vault/`, fonts and the favicon load
    - 375px with touch, 1280px, keyboard only (skip link first), console free of errors
  - Compare colours and type with the app's screenshots in `context/screenshots/`
  - `npm run verify` at the root:
    - runs both sides once, then skips both
    - after a change in `site/` only, re-runs only the site
  - `npm pack --dry-run` lists no `site/` file
  - The deploy job can't run before Pages is on. Check the workflow by reading it, and with a pull request run of `check` once pushed

- Deviations recorded during implementation:
  - No `tw-animate-css` or `shadcn/tailwind.css`: the three copied components use neither
  - `GitHubIcon` holds GitHub's mark, as lucide 1.x has no brand icons
  - The workflow also runs on `eslint-rules/**`, as the site lints with its comment rule
  - Deploy stays by hand; whether a push deploys after launch is left to Phase 45
