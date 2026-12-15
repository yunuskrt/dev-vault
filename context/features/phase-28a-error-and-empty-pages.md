# Phase 28a — Not-Found, Error and Empty Pages

## Status

Completed

## Goals

Every dead end says what happened in one sentence and offers a way on. Today an unknown address shows Next.js's own "404", and a page that fails shows Next.js's own error text.

- `src/components/dashboard/SystemPage.tsx`: the shared look, in the app's frame with the sidebar. `MainHeader` with the title, one sentence, and the buttons. The search stays, as it's the fastest way to what the user wanted
- **Not found**, with status 404:
  - `src/app/not-found.tsx` for an unknown address
  - `src/app/items/[type]/not-found.tsx` for an unknown type
  - `src/app/collections/[collectionId]/not-found.tsx` for a collection that is gone
- **Error**, `src/app/error.tsx`: a page that failed, with **Try again** (`retry`) and a link to the dashboard. The sidebar keeps working
- **Global error**, `src/app/global-error.tsx`: the layout itself failed, so there is no sidebar. It has its own `<html>` and `<body>`, imports `globals.css` and sets the `dark` class. **Try again** only
- No error page shows the error's own text: it can hold a path. They say that the details are in the terminal where DevVault runs
- **A vault that disappears while the app is open**, such as a removed disk: **Try again** leads to the setup screen, which says what is wrong, and back to the page once the vault is there again
- **Setup screen**, `VaultSetup.tsx`: gets **Try again**, so the user needn't reload after creating the folder. "No vault configured" stays only for a path that isn't set. With a path that doesn't work, the heading is "Can't open your vault"
- **Empty lists say what to do next:**
  - Dashboard: Pinned Items, Recent Items and Recent Collections show an `EmptyState`. Today only their heading is left
  - Favorites, a collection and a type: the sentence names the next step

## Texts

| Where | Title | Sentence | Buttons |
| --- | --- | --- | --- |
| Unknown address | Page not found | There is no page at this address. | **Go to dashboard** |
| Unknown type | Type not found | DevVault has no item type with this name. | **Go to dashboard** |
| Missing collection | Collection not found | It may have been deleted or renamed on another computer. | **All collections** |
| Page failed | This page couldn't load | Something went wrong. The details are in the terminal where DevVault runs. | **Try again**, **Go to dashboard** |
| App failed | DevVault couldn't load | The same sentence | **Try again** |

| Empty list | Sentence | Button |
| --- | --- | --- |
| Pinned Items | Nothing pinned yet. Open an item and choose Pin. | |
| Recent Items | Your vault is empty. Create your first item. | **New Item** |
| Recent Collections | No collections yet. Use them to group items of any type. | **New Collection** |
| Favorites | No favorites yet. Open an item and choose Favorite. | |
| A collection | No items in this collection yet. Add one from an item's form. | |
| A type | No Snippets items yet. (with the type's own name) | **New Snippet**, already above the list |

## Open Questions

Answered at load on 2026-12-16. The default stood:

- One folder that DevVault may not read, such as `notes/` without permission, makes the whole app fail. Show the rest and list that folder under the vault issues? Default: no, only the global error page. A vault with a part missing looks like lost items, and the case is rare

## Out of Scope

- Anything while a page loads, and a stopped server: 28b
- Files that can't be read: the vault issues list has them already
- An item that is gone: the drawer already says so (`MissingItem.tsx`)
- Error pages for API routes: they answer with JSON or a plain status

## Notes

- Depends on: none
- Decided by the user on 2026-12-16: **no `loading.tsx`, on any route**. Measured on a build: going from page to page takes about 40 ms today and about 320 ms with one, as React keeps a loading screen up for at least 0.3 s. With 2,000 notes both took about 310 ms. It would also turn the 404 of an unknown type or collection into a 200. 28b shows progress in another way
- Checked on 2026-12-16 on a build with test pages:
  - `notFound()` and unknown addresses both show `app/not-found.tsx` inside the sidebar. The status is 404 as long as there is no `loading.tsx`
  - In production an error from the server reaches the browser without its own text
  - `walkVault` lets a folder it may not read throw, and the root layout passes on every error that isn't a `VaultError`
- Constraints:
  - Next.js sends a `not-found.tsx` with every route below it, so they are server components with links only
  - `error.tsx` and `global-error.tsx` must be client components. `client-boundary.test.ts` must still pass: no vault code in them
  - `retry` is the prop's name in Next.js 16.5: `node_modules/next/dist/docs/app/api-reference/file-conventions/error.md`. Check that it also loads the layout again; otherwise **Try again** can't reach the setup screen
  - New `.tsx` files in `src/app/` follow the component template too
- Verification:
  - **A throwaway vault** on port 3100, with a build: the dev server shows its own error overlay. No unit tests: these are pages and components
  - `/nope`, `/items/nope` and `/collections/nope`: the text, the status (`curl`), the sidebar and the buttons
  - Page error: rename the vault folder while the app is open, then click a sidebar link. Try again before and after the name is put back
  - Global error: `chmod 000` on `notes/`, then reload. Put it back, then Try again
  - Setup screen: no path set, a path that doesn't exist, then create the folder and Try again
  - A vault with no files for every empty list
  - 375px, 1280px, light mode and keyboard only. After **Try again** the focus isn't lost. The only console errors are the ones the test causes
  - `npm run check` passes
- **Deviations recorded during implementation:**
  - The fonts moved from `layout.tsx` to `src/lib/fonts.ts`, with the class of `<html>`. The global error page replaces the layout and would otherwise lose them
  - Added `RetryButton.tsx`, one **Try again** for all three places. Next.js replaces the button on every attempt, so it moves the focus to the page when the focus would be lost
  - On the dashboard the error page has no **Go to dashboard**: it would lead to the same page and do nothing
  - Recent Collections uses the existing button, whose label is "New collection"
  - A type uses its name as the app shows it, which is singular: "No Snippet items yet."
  - The **New collection** and **New Item** buttons in empty lists are 44px high on touch. So is the one at the top of the Collections page, as it's the same component
  - After an error in the browser's own code, both error pages name the browser's console instead of the terminal: the details are only there. Server errors are told apart by their `digest`. Unit tests in `error-text.test.ts`
  - With a path that doesn't work, the setup screen no longer shows "Getting started" or suggests `npm run seed`: that could put a new vault in the place of one on a disconnected disk. It says to connect the disk, correct the path or create the directory. The text is in `config.ts`, so it's the same everywhere
  - Recent Items says "No items yet. Create your first item.": a vault with collections but no items isn't empty
  - Confirmed: `retry` loads the layout again, also from the global error page
