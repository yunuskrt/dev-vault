# Phase 45a — Site Metadata

## Status

Completed

## Goals

The site's side of launch: what a link to it shows when shared, a sitemap, the last console warnings, and the SSH example. Nothing here points at the site before it is live.

1. **Base URL:** `metadataBase` in `site/src/app/layout.tsx` set to `https://yunuskrt.github.io/dev-vault/`, held once in `site/src/lib/links.ts` as `SITE_URL`
2. **Open Graph and Twitter card:** site name, type `website`, the page's own URL, title and description, and `summary_large_image`. Each docs topic and `/docs` share their own title and description, not the home page's
3. **Shared image:** `site/src/app/opengraph-image.png`, 1200×630, of the dashboard, with `opengraph-image.alt.txt`. Taken by `npm run site:screenshots` (a 1200×630 shot added to `site-shots/landing.shots.ts`), on the seeded throwaway vault like the others
4. **Sitemap:** `site/src/app/sitemap.ts`, static, listing `/`, `/docs/` and the 16 topics from `DOCS_TOPICS`, each URL in full with the base path and the trailing slash
5. **404 page:** its two font-preload warnings gone, or, if Next.js adds them and nothing in `site/` can stop them, the reason recorded in `context/docs/` and the row moved to Known gaps as a decision taken
6. **SSH example:** the SSH address in `README.md` (§ Syncing with a Git host) and `site/src/content/docs/setup.mdx` replaced as the open question decides
7. **Docs:** `context/website-overview.md` updated: the metadata, the sitemap, no `robots.txt` and why

## Open Questions

Defaults stand unless changed at load:

- The example address while a Git login over SSH is untested? Default: `https://github.com/you/devvault.git`, as the Remotes topic already shows, because the site claims nothing that isn't tested and GitHub offers HTTPS first
- A `robots.txt`? Default: none, because crawlers read it only at the domain's root (`yunuskrt.github.io/robots.txt`), never under `/dev-vault/`; the sitemap can be given to a search engine by hand
- The shared image: a shot of the app, or one drawn in code with `ImageResponse`? Default: the dashboard shot, because the site uses real screenshots

## Out of Scope

- The README's link to the site, `homepage` in `package.json`, the changelog, turning on Pages, the deploy and 0.4.0: 45b
- Canonical links, search in the docs, analytics: not planned (`context/website-overview.md` § Out of scope)

## Notes

- Depends on: 44c
- Answer at load: the HTTPS example address, as recommended
- Known gaps it takes: the 404 warnings; the SSH decision. The Website workflow's `check` job has run on GitHub and passed (six pushes to `main`, last on 9798acf); only the first deploy is left, in 45b
- Constraints:
  - `site/` never imports from the app's `src/`; coding standards as in 42–44
  - `metadataBase` with a base path: check that the image and page URLs come out with `/dev-vault/` once, not twice or missing
  - The screenshot runs on a throwaway seeded vault, never `~/devvault`; the three AI shots run only with `OPENAI_API_KEY` set in the shell, so leave them as they are unless asked
- Verification:
  - `npm run build` in `site/`, then read the `<head>` of `out/index.html`, a topic page and `out/404.html`: every `og:` and `twitter:` URL absolute, with the base path once
  - `out/sitemap.xml` lists 18 URLs, each opening in the preview on port 3201
  - Preview: home, a topic and a missing page with the console clean; the new image opened at its URL
  - `npm run verify` passes
- Deviations recorded during implementation:
  - The shared image is `site/src/assets/screenshots/opengraph-image.png`, imported and named in each page's metadata, with its alt text in code: a page's own `openGraph` replaces the layout's, so an `app/opengraph-image.png` vanished from the docs pages
  - `metadataBase` is the origin, `https://yunuskrt.github.io`: Next.js adds the base path to images, so it showed twice; `BASE_PATH` is shared with `next.config.ts`, and `SITE_URL` serves the sitemap
  - The 404 page's font warnings stay: Next.js adds its font preloads after the page has loaded, and turning preload off would slow every other page. Reason in `context/docs/code-notes.md` § The website's metadata; `/todo done` turns the gap into a decision taken
