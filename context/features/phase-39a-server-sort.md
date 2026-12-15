# Phase 39a — Sort on the Server

## Status

Completed

## Goals

Paging needs the whole list sorted before it is cut, so sorting moves from the browser to the server. Nothing looks different yet.

- `src/lib/item-list-params.ts`, with no vault imports: `parseItemSort(value)` gives an `ItemSortId`, and `DEFAULT_ITEM_SORT` for a missing or unknown value
- `ItemSearchParams` (`src/types/dashboard.ts`) gains `sort`
- The three item lists read `?sort=` and sort on the server with `sortItems` (`src/lib/item-sort.ts`): `/items/[type]`, `/favorites` and `/collections/[collectionId]`
- `ItemBrowser` takes `sort` as a prop and drops its own sort state and `useMemo`. `SortSelect` changes the address with `router.replace`, without scrolling. The default sort leaves `sort` out of the address
- `itemHref` (`src/hooks/useItemParam.ts`) keeps the other parameters in the address, so opening, refreshing and middle-clicking a card keep the sort. `CardLink`, `openItem` and the drawer's focus return use it
- Tests: `parseItemSort` with a known, an unknown, a repeated and a missing value; `itemHref` keeping `sort` and replacing an old `item`

## Open Questions

Answered at load on 2026-12-15. Both defaults stood:

- Where is the chosen sort kept? Default: in the address (`?sort=name-asc`), because Back, refresh and a copied link keep it, and the server reads it the way it reads `?item=`. A cookie would keep one sort for every list, even after a restart
- Does a sort change add a history entry? Default: no (`router.replace`), so Back leaves the list instead of undoing sorts one by one

## Out of Scope

- Pages and the page size: 39b
- The dashboard's Recent and Pinned sections: short lists with their own order
- The All Collections page: it sorts collections, not items, and stays in the browser

## Notes

- Depends on: none
- `ItemDrawer` finds the card to return the focus to with `a[href="…itemHref(id)"]`. With more parameters in the link, that selector must still match
- `useItemCreate` sends a new item to its type's page with `itemHref`: a sort there must not carry over from another list
- Constraints:
  - `item-sort.ts` and `item-list-params.ts` stay free of vault imports; the client-boundary test must still pass
  - `SelectValue` is empty in server HTML: `context/docs/code-notes.md` § UI libraries
- Verification:
  - **Creating an item writes: a throwaway vault** on port 3100, for every check. Check the dev console too, not only a build
  - Each sort on each of the three pages; refresh and Back keep it; an unknown `?sort=x` shows the default
  - Open a card, refresh, close: the sort stays. A middle click opens the same sort in a new tab
  - Create an item from a sorted list: its type's page opens on the default sort
  - 375px and keyboard only. `npm run check` passes
- **Deviations recorded during implementation**:
  - `ItemBrowser` shows the new choice at once with `useOptimistic`. Otherwise the select would show the old sort until the server answers
  - The lists are sorted in `dashboard-data.ts`, not in the pages: `getItemsByType`, `getItemsByCollection` and `getFavoriteItems` take the sort. 39b can then cut a list before it looks up the size of every file
  - `itemHref` takes the address to keep as a second argument. Without it nothing is kept, which is what a new item's page needs
  - `withItemSort`, which writes the sort into the address, and `firstParam`, shared with `getLinkedItem`, are in `item-list-params.ts` too
  - Found in the review: `withItemSort` doesn't use `URLSearchParams.size`. Safari 16.4 and Chrome 111, which Next.js supports, don't have it, and choosing a sort did nothing there
