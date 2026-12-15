# Phase 23a — Search Index

## Status

Completed

## Goals

The server can search every item's title, content, tags and type, and answers with a short list of results. Nothing on screen changes yet; 23b adds the drop-down.

- Add `minisearch` (7.2.0) as a dependency
- `src/lib/search/index.ts` (server-only): build a MiniSearch index from `loadVault().items`
  - Fields: `title`, `tags`, `type` (the id and its label, such as `snippet Snippet`), `description`, `content`, `url`, `fileName`
  - An image or file item is found by its title, tags, description and file name; a file's text preview by its content too
  - Boosts: title 3, tags 2, everything else 1
  - Words are joined with AND: `docker net` finds only items with both
  - Every word matches the start of a word (`net` finds `network`). A typo is allowed only in a word of 5 letters or more (`fuzzy: 0.2`)
- Keep one index in memory and build it again only when the vault changed: its key is every item's id with its revision, which `readVault` already gives (`itemRevisions`). So an edit in another program, a pull or a delete shows up on the next search
- `searchItems(query)` returns at most 20 results, best first. Each one has:
  - `id`, `type`, `title`
  - `snippet`: the line that matched, from the content or the description, cut to about 120 characters around the first match. Left out when only the title, a tag or the type matched
  - `highlights`: where the matched words are in `snippet` and in `title`, as `[start, end]` pairs, so the browser can mark them without searching again
- `GET /api/search?q=…` in `src/app/api/search/route.ts`, answering `{ results }`
  - An empty query, or one of fewer than 2 characters, answers `{ results: [] }`
  - A query longer than 200 characters is cut to 200
  - Vault not configured or unreadable: 503 with a plain message, no path. Any other error: 500 with "Search failed", and the details in the server log
- `src/types/search.ts`: the result type, shared by the route and 23b
- Unit tests next to the code: `index.test.ts` and `route.test.ts`

## Contract

```ts
type SearchResult = {
  id: string
  type: ItemTypeId
  title: string
  snippet?: string
  highlights: { title: [number, number][]; snippet: [number, number][] }
}

searchItems(query: string): Promise<SearchResult[]>
// GET /api/search?q=docker%20net → 200 { results: SearchResult[] }
```

## Open Questions

Defaults stand unless changed at load:

- A Route Handler or a Server Action? Default: a Route Handler, because Server Actions from one page run one at a time and hold back other transitions (`context/docs/code-notes.md` § Address and scroll), and a `fetch` can be cancelled when the next letter is typed. A CLI or the MCP server (phase 40) can use it too
- Build the index on every search, or keep it? Default: keep it, keyed by the item revisions. The vault is still read on every request, as everywhere else; only the indexing is saved
- How many results? Default: 20. More belongs on a results page, which is not planned
- Does an unreadable file show up? Default: no. It is not loaded, so it can't be indexed; the vault issues list already names it

## Out of Scope

- The drop-down under the search box: 23b
- Collections in the results: the command palette in phase 24 has a Collections group
- A results page, filters by type or tag, saved searches
- Searching inside images or binary files

## Notes

- Depends on: none
- Constraints:
  - Vault content stays on the server: the route sends only the fields in `SearchResult`, never the whole content
  - `src/lib/search/` imports `server-only`. `src/lib/client-boundary.test.ts` must still pass, unchanged
  - Only `src/types/search.ts` may be imported by client code
- Verification:
  - `npm test`: matching by title, tag, type, content, description, URL and file name; title above content for the same word; AND between words; start of a word; a typo in a long word but not a short one; Turkish letters (`ş`, `ı`) in a title; at most 20 results; the snippet and highlight positions; the index is rebuilt after an item changes, is added or is deleted, and is kept when nothing changed
  - Route tests: empty and short queries, a long query cut, a missing vault gives 503 with no path in the text
  - Measure on a throwaway vault with 1,000 notes: the first search (build) and a later one. Record both under Notes
  - Read-only, so the user's dev server on port 3000 may be used to call the route. Larger vaults go on a throwaway one on port 3100
  - `npm run check` passes
- Measured on Windows on 2026-12-15, production build, 1,000 notes of 30 lines (4.2 MB): a search that builds the index 0.33 s, a later one 0.17 s. Reading the vault takes most of it: the notes page took 0.55 s

**Deviations recorded during implementation:**

- The `type` field holds only the type id. Its label is the same word once case is dropped (`url` and `URL`), so indexing both added nothing
- A second module, `src/lib/search/text.ts`, holds the word splitting, folding, highlights and snippet. They need no vault, and `index.ts` stays short
- Words split on anything that is not a letter or digit, not on MiniSearch's spaces and punctuation, so `$HOME` finds `home` and `docker-compose` finds `compose`
- Accents and case are dropped from every word, not only from Turkish letters: `sifre` finds `Şifre`, `istanbul` finds `İstanbul`. The spec asked only that Turkish letters work
- A highlight marks the whole matched word, not only the typed part: `netw` marks `Networking`
- The route also sends `Cache-Control: no-store`, so the browser never answers a search from its cache
