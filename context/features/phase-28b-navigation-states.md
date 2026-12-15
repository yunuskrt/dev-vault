# Phase 28b — Slow and Failed Navigation

## Status

Completed

## Goals

A click that takes long shows that it's working. A click while DevVault is stopped says so and keeps the page. Today the browser's own "This site can't be reached" replaces the app, with everything typed in it.

- **Is the server there?** `src/app/api/ping/route.ts` answers 204 and reads nothing. `isServerReachable()` in `src/lib/server-reachable.ts` asks it. Only a failed connection means no: a server that is slow to answer is still running
- **One way to navigate**, `src/hooks/useNavigate.ts`: asks first, then runs `router.push` or `router.replace` in a transition. When the server isn't there, the page stays and a toast shows `UNREACHABLE_MESSAGE`. Ten clicks show one toast, not ten. It gives `isPending`
- **`src/components/dashboard/AppLink.tsx`**, a `Link` that uses it through `onNavigate`. It replaces `Link` in `SidebarRow`, `SidebarContent`, `CollectionCard`, `PageLink`, `SystemPage` and the drawer's `ItemHeader`. A middle click, Ctrl+click and prefetching work as before
- **The old page stays while the new one loads**, with a small spinner on the clicked link after 0.2 s. A fast page never shows one
- **The command palette** uses `useNavigate` too, for pages and for items that only the server has (`pushItem`, `goToItem`)
- **Sorting** (`ItemBrowser.tsx`):
  - With the server stopped, the toast shows and the select goes back to the old sort
  - While it loads, the spinner shows beside the select
  - **Opening a card doesn't drop the new sort.** The drawer opens at once, the list behind it gets the new order, and the address has both `sort` and `item`. Closing the drawer keeps the sort
- **Try again** (`RetryButton.tsx`, from 28a) asks first too. When the server isn't there, the page stays and the message shows next to the button, not as a toast: the setup screen and the global error page have no toasts. It goes away on the next try
- Tests: `isServerReachable` with an answer, a refused connection and a slow server; the route; and what the sort's address becomes when a card opens in between, if that ends up in a function of its own

## States

| State | What shows |
| --- | --- |
| Under 0.2 s | Nothing. The new page replaces the old one |
| Slower | The old page, still usable, and a spinner on the clicked link. Another click wins over the first |
| Server stopped | The old page and one toast: "Could not reach DevVault. Check that it is still running." |
| Server back | The next click works, without a reload |

- 375px: a click closes the sidebar, and the link with its spinner goes with it. The spinner shows in the top bar, beside "DevVault"
- With reduced motion the spinner doesn't turn

## Open Questions

Answered at load on 2026-12-16:

- A banner while the server is stopped, with a check every few seconds? No, the default stood. A toast after a click is enough, and nothing needs to ask all the time
- Cover the **Try again** button of 28a, which came after this spec was written? Yes. `SystemPage` joined the list of links for the same reason

## Out of Scope

- `loading.tsx` and skeletons: decided against, see 28a
- Reload, Back and Forward with the server stopped. Reload is the browser's own request; Back and Forward mostly come from memory
- A server that stops between the question and the click's own request, a few milliseconds later
- Saves with the server stopped: they already say so (`callAction`)
- Refreshing an idle page: 28c

## Notes

- Depends on: 28a
- Decided by the user on 2026-12-16: the old page stays, with a spinner, instead of loading pages
- **Don't turn on Next.js's `experimental.useOffline`.** It waits for the server and then sends everything again, also a save whose answer was lost. Tried on 2026-12-16 on a build: creating one note with a lost answer made two files. Without it, one file, and the form stays open
- Checked on 2026-12-16 on a build:
  - With the server stopped, both a sort and a sidebar link end on the browser's error page. When its request fails, Next.js opens the address the normal way (`fetch-server-response.js`)
  - A card opened during a slow sort leaves the address without `sort`, and the list in the old order. Next.js drops a pending navigation when another one starts, and `pushState` counts as one (`dispatchAction` in `app-router-instance.js`). `openItem` also reads the address before the sort is in it
- `PageSizeSelect` has the same problem solved: it writes the address first, and its Server Action gets a refresh after being dropped. A dropped `router.refresh()` doesn't get one, so the sort needs its own check: when the address and the shown list differ, load again
- Constraints:
  - After an `await`, `router.push` needs a `startTransition` of its own, or `isPending` ends too early
  - `useSearchParams` falls behind while an action runs: `context/docs/code-notes.md` § Address and scroll
  - `CardLink` stays a plain `Link`: it opens the drawer without the server
  - `SidebarContent` closes the phone's sidebar through `onClick`, also when the server turns out to be stopped. The toast shows either way
  - The navigations after a save (`useCollectionForm`, `useItemCreate`, `DeleteCollectionDialog`) stay as they are: the server has just answered
- Verification:
  - **A throwaway vault** on port 3100, with a build: prefetching only works there
  - Server stopped, with text typed in the search: a sidebar link, a collection card, Next page, a sort, a page and an item from the palette. Then start it and click again
  - Server stopped: **Try again** on a page error, the global error page and the setup screen. Then start it and try again
  - A slowed request: the spinner, a second click during it, and a card opened during a sort, then Escape, Back and a reload
  - Fast pages: no spinner, and about as fast as the 40 ms of today
  - Middle click and Ctrl+click open a new tab
  - 375px with touch, 1280px, light mode, reduced motion and keyboard only. The focus stays on the link, no console errors with the server running
  - `npm run check` passes
- **Deviations recorded during implementation:**
  - One `NavigationProvider` holds the transition, not each `useNavigate`. A link's own `isPending` would keep spinning after a newer click. `useNavigate` gives `pending`, with the `source` that was clicked, instead of `isPending`
  - A page or item opened from the command palette or the search shows its spinner in the search box, in place of the magnifier: the palette has closed by then
  - On a phone the top bar shows the spinner for every slow navigation, not only after the sidebar closes. A card or the sort then has two: its own may be scrolled out of view
  - In the collapsed sidebar the spinner sits beside the icon, so the icon stays in its place
  - A new sort waits in `useItemSort`, not in the address. Writing the address first made the page hang after a reload and Back: `context/docs/code-notes.md` § Navigation
  - So a reload loses a sort whose list hasn't arrived. After a card was opened during a slow sort and the page reloaded, closing the card shows the old sort
  - A card that opens cancels a page that still loads (`latest-navigation.ts`). Otherwise that page would replace the drawer
  - `pushItem` forgets an item whose page never came, as closing another item could then leave the page
  - The message of **Try again** shows below the buttons, as there is no room beside them at 375px
  - Found in review: a link or Back on the same list forgets a sort that still loads. Before, the sort loaded again and replaced the page that was asked for
  - Found in review: a newer click, a card or Back aborts the question whether the server is there. `isServerReachable` takes a signal for it. Before, a slow answer held the newer page back
