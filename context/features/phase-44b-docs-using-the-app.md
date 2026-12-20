# Phase 44b — Docs: Using the App

## Status

Completed

## Goals

Topics 4–9 of `context/website-overview.md` § Docs topics: the app's daily use, then Git. Each topic is one MDX file in `site/src/content/docs/` and one entry in `site/src/lib/docs.ts`, in the frame of 44a.

1. **Items** (`items`): the seven types and what each holds; **New Item**; edit in the drawer; delete; favorite, pin and copy; tags; the Markdown and code editors
2. **Files and images** (`files`): add an image or a file in **New Item**; import many files at once; download; previews; where they land in the vault (each asset and its `<filename>.md`)
3. **Collections** (`collections`): create, edit and delete one; add an item to several or none; a folder is not a collection
4. **Search and the palette** (`search`): the header search (titles, content, tags and types) and its keyboard use; the palette on Ctrl+K (⌘K on a Mac), which finds items and pages and runs actions
5. **Git and sync** (`git`): what Commit does; **Sync** and `devvault sync`; a conflict, and keeping mine or theirs for each file; auto-commit in `.devvault/config.json`, 5 seconds after the last change, never pushing; `git-changes.png` and `git-conflict.png` with the crops of 43a
6. **Remotes** (`remotes`): make an empty repository; **Add remote** or **Add a remote** in **Settings**; **Change** and **Remove**; the README's table of what to do when the repository moved or was deleted; `devvault init ~/devvault --clone <address>` on another computer
7. The palette page shows `palette.png` with its crop

## Open Questions

Defaults stand unless changed at load:

- New screenshots for items, files and collections? Default: no, the eight shots of 43a only, because each new shot needs the script and a rerun; text and code blocks carry these pages
- Show the item types' colours and icons on the Items page? Default: yes, with `site/src/lib/item-types.ts`, as on the landing page

## Out of Scope

- AI, several vaults, vault files, settings and troubleshooting: 44c
- Any change to the app

## Notes

- Depends on: 44a
- Constraints:
  - Most of these topics are not in the README: take each button name, limit and behaviour from the app's code (`src/components/`, `src/actions/`, `src/lib/`), and confirm on a seeded throwaway vault
  - Nothing from README's "Not tested yet"; no numbers that weren't measured
  - The writing rules and coding standards of 44a
- Verification:
  - The app on a throwaway vault: `DEVVAULT_PATH=<temp>/vault npm run seed`, then `next start -p 3100`, to check each step as written; Git steps with a local bare repository as the remote
  - The preview at `http://127.0.0.1:3201/dev-vault/docs/`: each new page, the sidebar order, previous and next; 1280px, 375px with touch, keyboard only, console clean
  - `npm run verify` passes
- Deviations recorded during implementation:
  - Remotes uses an `https://` example and drops "such as an SSH key": SSH login is on the README's "Not tested yet" list
  - The Items page shows the types in a new `ItemTypeTable` (icon, what each holds, folder), not the landing page's chip list
