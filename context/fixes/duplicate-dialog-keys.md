# Fix — Two Dialogs Share One Key in the Dashboard Shell

## Status

Completed

## Goals

On every page load in development, React logs "Encountered two children with the same key, `0`". In `src/components/dashboard/DashboardShell.tsx`, `NewItemDialog` and `CollectionDialog` (or `DeleteCollectionDialog`) are siblings, and each takes its `key` from its own counter. Both counters start at 0, and they meet again whenever they reach the same number.

- Each dialog's key gets its own prefix: `new-item-…`, `collection-form-…` and `collection-delete-…`, so no two siblings can share one
- The counters still give each opening a new key, so each form starts fresh

## Notes

- Found by the user on the dev server on 2026-12-15, after 22b. React warns only in development, and 22a and 22b were checked on production builds
- Duplicate keys are unsupported: React may keep one dialog's state for the other
- No unit test: it is a component, and the code has no logic to test
- Verification:
  - **Dev server on a throwaway vault** on port 3100 (`next dev`), never the user's own vault
  - Load `/` and a collection's page: no warning in the console
  - Open and close New Item, New Collection, Edit and Delete in turn, twice each: no warning, and each form opens empty or with its collection's values
  - `npm run check` passes

**Deviations recorded during implementation:**

- The dev server ran from a copy of the repo in a temp folder, without `.env.local`. Next.js allows one `next dev` per folder, and the user's own runs in the repo
