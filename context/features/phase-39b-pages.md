# Phase 39b — Pages

## Status

Completed

## Goals

- `src/lib/item-list-params.ts` gains `PAGE_SIZES = [25, 50, 100]`, `parsePage(value)` (a whole number from 1, else 1) and `parsePageSize(value)` (one of the sizes, else 25)
- `paginate(items, page, size)` there: the items of that page, `page`, `pageCount`, `total` and the range shown (`26–50`). A page past the end gives the last page
- The three item lists read `?page=` and the page size from the cookie `devvault-page-size`, sort the whole list, then cut it. The header's count stays the count of the whole list
- `src/actions/preferences.ts`: `setPageSize(size)`, a Server Action that checks the size with Zod and sets the cookie for a year. The page renders again with the new size, back on page 1
- `src/components/dashboard/ItemPagination.tsx` under the list: **Previous**, "Page 2 of 7", **Next** and "26–50 of 160", as `Link`s that keep `sort` and drop `item`. A page change scrolls to the top of the list
- A page size select ("25 per page") beside it, shown only when the list has more than 25 items
- A new sort goes back to page 1
- **Open** after creating an item works when the new item isn't on the page shown. Found at load: `useItemCreate` opens it without the server when the list is already there, so the drawer would say "This item isn't in your vault"
- Tests: `parsePage`, `parsePageSize` and `paginate` with an empty list, an exact multiple, a last page that isn't full and a page past the end; `setPageSize` refusing a size not in the list

## States

| State | What shows |
| --- | --- |
| No items | The list's empty message, no page controls |
| 25 items or fewer | No page controls, no size select |
| More than one page | **Previous** disabled on the first, **Next** disabled on the last |
| A page past the end, after a delete or an unfavorite | The last page |
| `?page=abc` or `?page=0` | Page 1 |

- 375px: the controls wrap under the list, **Previous** and **Next** stay at least 44px high on touch

## Open Questions

Answered at load on 2026-12-15. Both defaults stood:

- What does a page past the end show? Default: the last page, because deleting the last item on the last page should leave you beside it, not on page 1. It is rendered there, without a redirect, so an action's refresh never navigates
- One page size for every list, or one each? Default: one for all, kept in one cookie, because it is a preference for this screen, not for a list

## Out of Scope

- Page numbers to jump to: with 100 per page there are few pages
- Infinite scrolling
- The dashboard's sections and the All Collections page

## Notes

- Depends on: 39a
- The cookie is only a display preference: never a vault path or anything from the vault
- Setting a cookie in a Server Action returns the new page in the same round trip (`node_modules/next/dist/docs/app/api-reference/functions/cookies.md`)
- The drawer still opens an item from another page through `linkedItem`, so a link to any item works
- Unfavoriting on `/favorites` removes the card: the page shrinks, and past the end it shows the last page
- Constraints: no vault imports in `item-list-params.ts`; the client-boundary test must still pass
- Verification:
  - **The size select writes a cookie only, but the checks need many items: a throwaway vault** seeded and filled to 130 notes, on port 3100. Check the dev console as well as a build
  - 25, 50 and 100 per page, on `/items/note`, `/favorites` and a collection's page, with each sort
  - Delete the only item on the last page: the page before it shows
  - Create an item from page 2 and from a list sorted by name, then **Open** it
  - Rename an open item so that it moves to another page: the drawer keeps showing it
  - `?page=0`, `?page=abc`, `?page=99`
  - 375px with touch, light mode, keyboard only, no console errors. `npm run check` passes
- Deviations recorded during implementation:
  - A new size takes `?page=` out of the address before the action runs, as the action draws the page that the address asks for. If it fails, the old address comes back. Found in testing: asking for page 1 after the action undid a click on another page made meanwhile
  - Scrolling to the top is what `Link` does by itself, so there is no code for it. It goes to the top of the page, with the header and the sort
  - With one page but more than 25 items (30 items, 50 per page), the range and the size select show without **Previous** and **Next**
  - The range of one item is `126`, not `126–126`
  - Added: when **Next** or **Previous** is disabled after a page change, the focus on it is lost, so it moves to the main area
  - **Open** asks the server only when the new item's card isn't on the page. `pushItem` in `useItemParam.ts` marks that entry too, so closing takes one Back step
  - `src/lib/item-list-options.ts` reads the address and the cookie for all three pages
