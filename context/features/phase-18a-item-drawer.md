# Phase 18a — Item Drawer

## Status

Completed

## Goals

Data, on the server:

- Add `formatDate` to `src/lib/format.ts`: `Jul 12, 2026`. Server only, like `formatRelativeTime`
- Add `path`, `createdLabel` and `updatedDateLabel` to `DashboardItem` (`src/types/dashboard.ts`), filled in `toDashboardItem`. `path` is the item's file inside the vault, from `itemPaths`; it is never an absolute path
- Add `collections`, a list of `{ id, name }`, to `DashboardItem` for the links in the drawer. `collectionNames` leaves out unknown collections, so it doesn't line up with `collectionIds`
- Add `getItemById` to `src/lib/dashboard-data.ts`, returning a `DashboardItem` or `undefined`

State in the URL:

- `src/hooks/useItemParam.ts`: reads `?item=<id>` with `useSearchParams`, opens an item with `history.pushState` and closes it. Opening makes no server request, because the page already holds the item
- The four pages that list items (`/`, `/items/[type]`, `/favorites`, `/collections/[collectionId]`) read `searchParams.item` and pass the item it names down as `linkedItem`. This is for a refresh or a link to an item that isn't in the page's own list

The drawer:

- `src/components/dashboard/ItemDrawer.tsx` on `Sheet`, from the right. Its parts go in `src/components/dashboard/item-drawer/`
- Render it once in `ItemBrowser` and once in `DashboardItemSections`, which already hold the items. It looks in the page's items first, then at `linkedItem`
- Contents, in the order of § Layout. Content is plain here: text in a `<pre>` for code, prompts, notes and text files, the address for a link, the file name for an image or other file. 18b replaces this
- `ItemCard`: the title becomes a `Link` to `?item=<id>` that covers the card, as in `CollectionCard`. `onNavigate` cancels the navigation and opens the drawer, so a normal click is instant and a middle click still opens a new tab. `prefetch={false}`
- The card's Copy button sits above that link and doesn't open the drawer

Tests: `formatDate`, the new mapper fields, `getItemById` with a known and an unknown id.

## Layout

From `context/screenshots/dashboard-ui-drawer.png`, without the parts of later phases:

```text
┌──────────────────────────────────┐
│ [icon] Title                   × │
│        Snippet · React Patterns  │
│ Description                      │
├──────────────────────────────────┤
│ Content                          │
│                                  │  this part scrolls
│ TAGS     #react #hooks           │
│ Path     snippets/use-debounce.md│
│ Created  Jul 12, 2026            │
│ Updated  Jul 30, 2026 (2d ago)   │
└──────────────────────────────────┘
```

- 512px wide from `sm` up, full width on a phone
- The header stays in place while the rest scrolls
- A long title, path or tag wraps inside the drawer and never widens it

## States

| State | What shows |
| --- | --- |
| Open | The item |
| Unknown id | "This item isn't in your vault", and that it may have been deleted or renamed on another computer. Close works as usual |
| No description, tags or collections | That row is left out |
| Empty content | "This item is empty." |
| Loading | None: the item is on the page before the click |

## Open Questions

Defaults stand unless changed at load:

- What does closing do to the history? Default: the close button goes back one step if this page opened the drawer, and otherwise only removes `?item=`, because Back should never open an item again that was just closed
- Do pinned and favorite show in the drawer? Default: as the same small icons as on the card, because phase 19 turns them into buttons
- Are the collection names links? Default: yes, to `/collections/<id>`, because it costs nothing and the names are there anyway

## Out of Scope

- Highlighted code, Markdown, link, image and file views: 18b
- Copy, Favorite, Pin, Delete and Commit in the drawer: phase 19. No buttons that do nothing
- Editing: phase 20. The AI box in the screenshot: phases 25–27
- Opening an item from search: phase 24. It can use the same `?item=`

## Notes

- Depends on: none
- Decided before writing: the open item lives in the URL, and `Sheet` is the base
- Constraints:
  - `SheetContent` sets `data-[side=right]:w-3/4` and `data-[side=right]:sm:max-w-sm`. A new width needs the same prefixes, or both stay (`context/docs/code-notes.md` § UI libraries)
  - A layout gets no `searchParams`, so `DashboardShell` can't find the linked item
  - An item can be in both Pinned and Recent on the dashboard. One drawer, opened once
  - The drawer has no `SheetTrigger`, so check that focus returns to the card on close, and send it there if it doesn't
  - Keep showing the last item while the closing animation runs, or the drawer goes empty first
- Verification:
  - Nothing here writes, so reading the user's vault is fine. For the unknown id, the empty item and the missing fields, use a throwaway vault (`context/ai-interaction.md`)
  - At 1280px and 375px, on all four pages: click a card, the close button, Escape, a click outside, Back, Forward, refresh, and a middle click
  - Open `/?item=<id>` for an item that isn't in Pinned or Recent, and `/?item=nope`
  - Copy on a card copies and doesn't open the drawer. With the keyboard, Tab reaches the title and Copy as two stops
  - Sort a list, open and close an item: the sort order and scroll position stay
  - No console errors. `npm test` covers the data; `client-boundary.test.ts` still passes
- **Deviations recorded during implementation**:
  - `collections` replaces `collectionNames` instead of joining it: nothing on screen used the names alone
  - `getLinkedItem` in `dashboard-data.ts` is new. It reads `?item=` the same way for all four pages, and takes the first id when there are two, as the browser does
  - Opening is the plain function `openItem`, so cards don't follow the URL. The hook returns only the open id and `closeItem`
  - The history entry itself is marked when the app opens an item, so closing still goes back one step after a refresh
  - Opening while an item is already open replaces the history entry. A double click used to add two, and the drawer could then not be closed
  - The description is at the top of the scrolling part, not in the header. It can be 2,000 characters long, and in the header it pushed the content off a small screen
  - `ItemMarkers.tsx` is new: the pin and star, shared by the card and the drawer
  - The card title cuts itself off; its `<h3>` no longer does. A link inside a cut-off heading could be scrolled out of sight
  - For phase 19: a refresh while the drawer is open scrolls the list behind it to the top (`context/docs/code-notes.md` § Address and scroll). Nothing in 18a can start one
