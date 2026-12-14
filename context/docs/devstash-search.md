# DevStash Notes: Search (phases 23–24)

What to take from DevStash for these phases, adapted to the vault. Read by `/todo spec`. Sources and rules: `devstash-plan.md`. These are suggestions: the code and our screenshots win.

## 23 — Full-Text Search

DevStash doesn't have this. It sends every title and the first 100 characters of each item to the browser and looks for the exact text. Our goal is titles, content, tags and types, so:

- Keep the index on the server and send only the results. The vault's content stays out of the browser
- `loadVault` reads the vault on every request, so a saved index must be renewed when the files change, also after a sync or an edit in another program
- A match in a title or tag counts more than one in the content
- A result shows the type icon, the title and the line that matched

**Watch for:** DevStash planned fuzzy search, then shipped exact text matching. Start with the beginning of words, and allow a typo only in longer ones.

## 24 — Command Palette

- Cmd+K or Ctrl+K opens and closes it. The header's search box shows the shortcut
- shadcn `Command` (`cmdk`) in a dialog. Groups: Actions, Items, Collections
- An item opens its drawer, a collection opens its page
- Arrow keys, Enter and Escape work, and there is a clear "No results"
- Actions for us: New Item, New Collection, Commit, Sync
- On a phone the header has no room for a search box; DevStash shows only an icon there

**Watch for**

- `cmdk` filters the list itself. Turn that off (`shouldFilter={false}`) when the server has already searched
- Each entry needs its id in `value`. DevStash uses the title, so two items with the same title clash
- DevStash loads its data once, when the app opens. Anything created later needs a refresh
