# Fix — New Items and Titles Replace Files DevVault Couldn't Read

## Status

Completed

## Goals

A name counts as free today when no *loaded* item uses it. A file that DevVault couldn't load, such as a hand-made `notes/docker.md` without frontmatter, doesn't count, so it is replaced without a warning. If it was never committed, it is gone.

- **Creating an item never replaces a file.** With `notes/docker.md` in the way, a new note called "Docker" is saved as `notes/docker-2.md`, as it already is when an item has the name
- **The same for a collection.** `createCollection` looks at the files in `collections/`, not only at the ids of the collections that loaded
- **A new title never moves an item onto another file.** Today an item that Git doesn't track, or any item in a vault without Git, replaces the file. A tracked one fails with "Git reported an error". All of them take the next free name
- **What counts as taken:** anything on disk with that name, whatever its capitals are, a link included. The item's own file doesn't count, so changing `Docker.md` to the title "Docker!" must not give `docker-2.md`
- **The write itself refuses too.** A new file is created only if it doesn't exist yet, as uploads do with `writeNewFile`, and the next name is tried when it does. So a file that another program adds at the last moment is safe as well

Tests on real repositories in `mutations.test.ts`: every row of the table in § Notes that is lost today keeps its file, and a case for a file that appears between the look and the write.

## Notes

- Out of scope:
  - Showing or repairing such a file. The sidebar already lists it as a problem
  - An unreadable file that holds the same `id` as a new item. Nothing is lost: once the file is repaired, it is listed as a duplicate
  - A file that another program adds during a title change, between the look and `git mv`. Git refuses for a tracked item; the gap is a few milliseconds for the others
- Depends on: 21a, for `writeNewFile`
- Checked on 2026-12-15 on throwaway vaults on macOS, with a file of the user's own in the way:

| Action | The user's file |
| --- | --- |
| New note "Docker", with `notes/docker.md` | lost |
| The same, with `notes/Docker.md` | lost |
| The same, with `notes/docker.md` as a link to another file | the other file is lost |
| New collection "Docker", with an unreadable `collections/docker.md` | lost |
| The same, with a readable one whose `id` is `other` | lost |
| New title, the item is tracked by Git | kept, with "Git reported an error" |
| New title, the item is not tracked | lost |
| New title, a vault without Git | lost |

- Default: a file in a merge conflict counts as taken too, so the new item gets the next name. Today creating it is refused. `assertWritable` stays, for a conflicted file that is missing on disk
- Collections can't be created in the app yet (phase 22), so only tests reach that part today
- Constraints:
  - `uniqueSlug` is not async and loops until a name is free, so the names are read before it. Read `context/docs/code-notes.md` § Slugs first
  - `walkVault` skips links and hidden files, so it can't answer "is this name taken?"
  - An image or file item is named after its asset, not after the slug, and stays as 21a left it
- Docs: update `context/docs/git-vault-notes.md` § Unreadable files, which says that names are picked from the items that loaded
- Verification:
  - On a throwaway vault on port 3100, put a plain `notes/docker.md` in the vault, then create a note "Docker" in the browser and rename another one to "Docker". The file keeps its text, and the notes get the next names
  - `npm run check` passes
- **Deviations recorded during implementation**:
  - An image or file item doesn't stay fully as 21a left it: an unreadable `.md` beside its asset is refused with `ITEM_EXISTS`, where it was replaced before. Uploads never reach this, because they pick another name
  - A failed upload removes only its own file again. The `.md` is now created by `writeNewFile`, which cleans up after itself, so a `.md` that another program wrote at that moment stays
  - `createCollection` also checks for a conflict on the chosen path, as items do. It didn't before
  - The list of names is `takenNames` in `writer.ts`, moved from `assetNames` in `assets.ts`. It now passes on every error but a missing folder
  - Found in review and added on request: edits wait in the same queue as new items. Two items that got one title at the same moment replaced each other in 11 of 12 runs without Git tracking, and a favorite and a pin set together kept only one. Deletes and collection changes don't use the queue yet
