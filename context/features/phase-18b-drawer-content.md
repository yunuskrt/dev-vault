# Phase 18b — Drawer Content

## Status

Completed

## Goals

Each type gets its own view in `src/components/dashboard/item-drawer/`, replacing the plain content from 18a.

Code (snippets, commands, text files):

- Add `shiki`. `src/lib/highlighter.ts` makes one highlighter with `shiki/core` and the JavaScript engine, and loads a language the first time it is needed. It runs in the browser, only after a drawer opens
- A language Shiki doesn't know is shown as plain text. Shiki throws on one, so check before asking
- `CodeBlock.tsx`: language in the header, a Copy button, scrolls sideways. The text shows at once and the colours follow, with no jump in layout. Light and dark themes both work

Prose (prompts, notes):

- Add `react-markdown`, `remark-gfm` and `@tailwindcss/typography`
- `MarkdownView.tsx`: 16px text, tables that scroll sideways, and every code block through `CodeBlock`. Loaded only when a prompt or note opens
- Headings start below the drawer's own title, so the outline is right for screen readers

Links:

- `src/lib/safe-url.ts`: true only for `http:` and `https:` addresses
- `LinkView.tsx`: the full address and an Open button, in a new tab with `rel="noopener noreferrer"`. An unsafe address shows as text, with a line that says why it can't be opened

Images and files:

- Add `assetPaths` to `VaultLoadResult`: the asset of each image or file item, only when it exists. `walkVault` already lists every file, so this needs no extra read. The asset is the item's path without `.md`, the same rule as `deleteItem`
- Add `assetUrl` to `DashboardItem`: `/api/assets/…` with each part encoded, or `null` when the asset is missing
- `ImageView.tsx`: the image fitted to the drawer, opening at full size in a new tab. Its alt text is the description, or else the title
- `FileView.tsx`: the file name, and its text in `CodeBlock` when it has any

Tests: `safe-url` (with `javascript:`, `file:`, `data:` and upper case), the language fallback, `assetPaths` and `assetUrl` with a missing asset, a subfolder, and a name with a space and `#`.

## States

| View | Loading | Empty | Error |
| --- | --- | --- | --- |
| Code | Plain text until the colours arrive | "This item is empty." | Stays plain text if the highlighter can't load |
| Prose | A short skeleton | "This item is empty." | Shows the Markdown as plain text |
| Link | — | — | Unsafe address: text only, no button |
| Image | Space is kept for it | — | "The image is missing from your vault", with the file name |
| File | — | "No preview for this file." | "The file is missing from your vault", unless its text is in the item |

## Open Questions

Defaults stand unless changed at load:

- Images inside a note? Default: not loaded. A web image shows as a link, a relative one as its alt text, because a remote image tells its server that the note was opened, and relative paths don't resolve in the app yet
- Download for a file? Default: wait for phase 21, which lists it. Until then a file without text shows its name only
- Which Shiki themes? Default: `github-dark` and `github-light`, on our own panel colour, because they are neutral next to the type colours

## Out of Scope

- Editing, and the editor choice: phase 20
- Previews on cards, upload and download: phase 21
- Rejecting unsafe addresses when an item is saved: phase 20, with the form. The schema can't reject them now, or an existing item would disappear from the vault

## Notes

- Depends on: 18a
- Decided before writing: Shiki for reading. It doesn't decide the editor
- Checked on 2026-12-14 with Shiki 4.6.1 and react-markdown 10.1.0:
  - `tsx`, `ts`, `sh`, `zsh`, `yml`, `py` and `docker` work as they are, so no map of short names is needed. `text` and `plaintext` are always allowed but aren't in the language list
  - react-markdown shows raw HTML as text, and turns `javascript:` and `file:` links into `href=""`. That is still a link, to the current page, so show those as text
  - It loads images from any address by default
- Constraints:
  - `z.url()` accepts `javascript:` and `file:`, so a link item in the vault can hold one. Content from a synced vault can't be trusted: no raw HTML, no `rehype-raw`
  - Render Shiki's tokens as elements, not with `dangerouslySetInnerHTML`. Their colours are known only at run time, so inline styles are allowed
  - Shiki and react-markdown must not be in the first page load. Compare the build before and after
  - ESLint warns about `<img>`. Use it here with one exception: `next/image` would keep its own copy of a file that is served with `no-store`
  - No file in the browser may import `src/lib/vault/`; `assetUrl` is built on the server
- Verification:
  - Use a throwaway vault: the seed writes no assets, so it shows the missing states, and adding a real PNG, an SVG and a text file by hand shows the others. Nothing in DevVault writes
  - Open a real image whose name has a space and `#`. `/collections/[collectionId]` doesn't decode its address, so check that the asset route does
  - One item of every type at 1280px and 375px: nothing is wider than the drawer, and code and tables scroll inside it
  - A note with a table, a task list, nested code blocks, `<script>`, a `javascript:` link and a web image. The network panel shows no request to another site
  - A snippet with an unknown language, and one with 2,000 lines: the drawer opens without a delay
  - No console errors. `npm run check` passes
- **Deviations recorded during implementation**:
  - Code over 200,000 characters, about 2,500 lines, stays plain. The app allows a million, and colouring that would block the page for seconds. Measured with 2,000 lines: text after 0.1 s, colours after 0.5 s
  - `package.json` overrides a package that `@tailwindcss/typography` pins to a version with a moderate advisory. Without it `npm audit` is no longer clean (`context/docs/code-notes.md` § Dependencies)
  - `assetPathFor` in `layout.ts` is new, so the reader and `deleteItem` share one rule
  - The drawer itself gets the focus when it opens. Radix would pick the first button or link, which can now be deep in the content
  - An image that exists but can't be read says "This image can't be shown"
  - Links in a note that aren't `http` or `https`, such as `mailto:`, footnotes and links to other files, show as text
  - An image inside a link shows as one link with its alt text, as a link can't hold another
  - If the Markdown view can't be downloaded, the note stays plain until the page is reloaded. Code tries again with the next item
  - First load: 274 KB before, 280 KB after. Shiki and react-markdown aren't in it
  - The asset route's `Content-Security-Policy` now allows inline styles and `data:` images, with the user's agreement. Without them an SVG that uses `<style>` turned black at full size, and one with an embedded picture showed it as broken. Scripts and outside requests stay blocked
  - A prompt or note over 200,000 characters stays plain, like code. One of a million took 14 s to show and froze the page for 7 s
  - `client-boundary.test.ts` now follows `import('…')`. It missed the Markdown view, the first of our components that loads later
