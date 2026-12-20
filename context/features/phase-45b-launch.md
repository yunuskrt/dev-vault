# Phase 45b — Launch

## Status

Completed

## Goals

Release 0.4.0 and the site go live together. The code changes are small; most steps are the user's own, done in order, each checked before the next.

1. **README:** a line near the top linking to the site and its docs, and the site under § More. Written so it reads right on GitHub and on npm
2. **`package.json`:** `homepage` set to `https://yunuskrt.github.io/dev-vault/`, so npm's page links to the site
3. **Changelog:** `## [0.4.0]` gets its date, and the website under **Added**, one line
4. **Before launch:** `npm run verify`, `npm run test:package` (the packed tarball installed and run), and `npm pack --dry-run` showing no `site/` file
5. **The user's steps, in this order** (listed in the spec for `/feature start` to hand over, never run by Claude):
   1. Turn on Pages: repository **Settings** → **Pages** → Source **GitHub Actions**
   2. Run the Website workflow by hand on `main` (**Actions** → **Website** → **Run workflow**)
   3. Set the repository's website field to the site's URL
   4. `npm publish`, then the `v0.4.0` tag and the GitHub release, as for 0.3.0
6. **Live checks** after step 2: every page of `out/` answers 200 at `https://yunuskrt.github.io/dev-vault/`, a missing page shows the site's 404, images and fonts load under `/dev-vault/`, `sitemap.xml` opens, the `og:` tags read right in the served HTML; after step 4, `npm view devvault version` shows 0.4.0 and the README's site link works on npm
7. **Deploy on push:** `.github/workflows/site.yml` deploys on a push to `main` that changes `site/`, as well as by hand. Merged only after the first deploy has worked
8. **Docs:** `context/website-overview.md` and `context/project-overview.md` say the site is live, and how it deploys

## Open Questions

Defaults stand unless changed at load:

- Deploy on every push to `main` that changes `site/`? Default: yes, because the docs then never lag behind `main`; a pull request only checks
- The README link: a line under the first paragraph, or a badge? Default: a plain line, as the README has no badges

## Out of Scope

- Any change to the app or the CLI: 0.4.0's content is done (`CHANGELOG.md`)
- A custom domain, analytics, announcing the release

## Notes

- Depends on: 45a
- Answers at load: deploy on every push to `main` that changes `site/`, as recommended; the README link is a plain line (default)
- Order matters: the README and `homepage` links point at the site, so they reach `main` only in the same session as the first deploy; the deploy-on-push change lands after Pages is on, or its first push fails
- The 0.4.0 commands (`vaults`, `use`, `forget`) are on the site, so publish soon after the site goes live
- The changelog date is 2026-12-21, the day of the first deploy; `/feature complete` moves it to the publish day if that is later
- Constraints:
  - Never publish, tag, make a release, change repository settings or ask for an npm password, 2FA code or token: the user does these
  - No key or real vault path in any command or log shared
- Verification:
  - Items 4 and 6 above, reported with what was seen; `curl` for status codes and headers, Playwright on the live site for the console at 1280px and 375px with touch
  - `npm run verify` passes before each commit
  - After launch, `/todo done` removes Phase 45's rows from Known gaps
- Deviations recorded during implementation:
  - The npm steps come after `/feature complete`: 0.4.0 must be published from `main` with the README link and `homepage` merged, so `npm view` and the README on npm are checked then, not before the commit
