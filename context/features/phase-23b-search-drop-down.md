# Phase 23b — Search Drop-Down

## Status

Completed

## Goals

The search box in the header works. Typing shows matching items in a list under it, and choosing one opens its drawer.

- `src/components/dashboard/main-header/HeaderSearch.tsx` (client) replaces the read-only `Input` in `MainHeader.tsx`, which stays a server component
- `src/components/dashboard/main-header/header-search/SearchResultRow.tsx`: type icon (`TypeIcon`), the title, and the matched line below it, with the matched words marked from `highlights`
- Searching:
  - From 2 characters, 150 ms after the last key
  - Calls `GET /api/search?q=` from 23a and cancels the request before it when a new letter is typed, so only the newest answer shows
- Choosing a result:
  - On a page with a drawer (dashboard, type pages, Favorites, a collection) it opens the item's drawer with `pushItem` from `src/hooks/useItemParam.ts`. The item may not be on the page; the server sends it as `linkedItem`
  - On All Collections and Settings, which have no drawer, it goes to `/?item=<id>`
  - The list closes and the query stays in the box
- Keyboard, as an ARIA combobox: Up and Down move through the results, Enter opens the one marked, Escape closes the list and a second Escape clears the box, Tab leaves and closes it. A click outside closes it too

## States

| State | What shows |
| --- | --- |
| Fewer than 2 characters | No list |
| Searching, first answer not back after 300 ms | One row: "Searching…" |
| Searching again | The last results stay until the new ones come |
| Results | Up to 20 rows, scrolling inside the list |
| No results | "No items match "<query>"" |
| Vault not set up (503) | The message from the server |
| Any other failure | "Search failed. Try again." |

## Layout

- The list is as wide as the search box and sits under it, above the page, at most 60% of the screen high
- At 375px the box already spans the header, so the list does too. Rows are at least 44px high for touch

## Open Questions

Defaults stand unless changed at load:

- A shadcn `Popover` or an own list under the input? Default: Radix `Popover` anchored to the input, opened without taking the focus, because it already handles the layer, a click outside and Escape. If it fights the input's focus, an own list with the same ARIA roles
- Where does the focus go after the drawer closes? Default: back to the search box, so the next result is one Down away
- A keyboard shortcut to reach the box? Default: none. Ctrl+K and Cmd+K come with the command palette in phase 24

## Out of Scope

- The command palette and its shortcut: phase 24
- A results page, filters and search history
- Collections in the results

## Notes

- Depends on: 23a
- Constraints:
  - `HeaderSearch` imports nothing from the vault: only `src/types/search.ts`, `TypeIcon`, the item type helpers and `useItemParam`
  - One component per file; `SearchResultRow` sits under `main-header/header-search/`
  - Read `context/docs/code-notes.md` § Address and scroll before using `pushItem`: the drawer, Back and the scroll position must behave as they do from a card
- Verification:
  - A throwaway vault with more than 100 notes on port 3100, as the result opens an item on another page; nothing is written
  - Every page with the header: type, see results, open one, close the drawer, Back
  - Up, Down, Enter, Escape twice, Tab; the focus after the drawer closes
  - Slow the network down, type fast, and open a result while a search still loads: the newest answer wins and no old one replaces it
  - Stop the server and type: the error row shows, and the page does not break
  - 375px and 1280px wide
  - The console on a dev server from a copy of the project on port 3100: no errors, no hydration warnings
  - `npm run check` passes

**Deviations recorded during implementation:**

- An own list, not a Radix `Popover`. The Popover's dismiss layer closes on Escape and on a press in the input itself, which the combobox must handle: the first Escape closes, the second clears, and typing keeps the list open. Chosen without building the Popover first
- More files than the two named: `src/hooks/useItemSearch.ts` (waiting, cancelling, the answer's state), `header-search/SearchList.tsx` and `header-search/MarkedText.tsx` (one component per file), `src/lib/search/marks.ts` with a test (cuts a text into marked parts)
- `src/lib/search/limits.ts` holds the minimum, maximum and result count, so the browser uses the server's 2-character minimum. 23a's constants moved there
- `MainHeader` takes `hasItemDrawer`, false by default. The dashboard, type, Favorites and collection pages set it. A page that forgets it sends results to the dashboard, which still works
- `ItemDrawer` remembers an opener marked `data-item-opener` when no card opened it, so the focus goes back to the search box
- The first result is marked until another is chosen, so Enter right after typing opens it
- A click outside closes the list through the input's blur. A press in the list keeps the focus in the input
- The number of results is announced in a hidden status line
- The list has `tabIndex={-1}`. Chrome lets Tab into a box that scrolls, and the list then closed under the focus, which fell to the page. Found in testing
- Up and Down wrap from the last result to the first and back, as most search lists do. The spec did not say
- Keys pressed while an IME is composing are left to it, so Enter that confirms Japanese or Chinese text does not open a result. Found in review
