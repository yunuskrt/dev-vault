# Restructure the Code

## Status

Completed

## Goals

Split the largest file and share the code that is repeated most, before phase 25. The app behaves exactly the same afterwards.

1. **Record first.** Before any change, record how the app behaves on throwaway vaults (§ Recording), so the same steps can be compared at the end
2. **Split `src/lib/vault/mutations.ts`** (911 lines) into the seven files in § Split. Functions move as they are. `mutations.ts` stays and exports the same names, so no import changes
3. **Share two patterns inside those files:**
   - `scheduleCommitFor(vault, verb, subject, title)`: schedule a commit only when `autoCommit` is on. 6 places
   - `queued(task)`: open the vault for writing, then run the task in the save queue. 7 places. `deleteItem` doesn't use it, as it isn't queued today
4. **Share the call to a Server Action** in `src/lib/call-action.ts`, with tests: `callAction(call)` gives the action's result, or a failure with `UNREACHABLE_MESSAGE` when the call itself fails. 8 places:
   - `src/hooks/`: `useCommit.ts`, `useSync.ts`, `useCollectionForm.ts`, `useItemEdit.ts`
   - `src/components/dashboard/`: `FlagButton.tsx`, `DeleteCollectionDialog.tsx`, `item-drawer/DeleteButton.tsx`, `item-pagination/PageSizeSelect.tsx`
5. **Share the error message** in `src/components/dashboard/AlertText.tsx`, with the two sets of class names used today. 5 places:
   - As a bar above the buttons: `NewItemDialog.tsx`, `CollectionDialog.tsx`, `item-drawer/ItemEditor.tsx` (only the first of its two alerts)
   - As plain text: `DeleteCollectionDialog.tsx`, `item-drawer/DeleteButton.tsx`
6. **Share the save shortcut** (Cmd or Ctrl with Enter) in `src/lib/save-shortcut.ts`, with tests. 3 places: `NewItemDialog.tsx`, `CollectionDialog.tsx`, `item-drawer/ItemEditor.tsx`
7. **Share two focus helpers** in `src/lib/focus.ts`:
   - `focusedElement()`: the element that has the focus, or null. 3 places: `useItemCreate.ts`, `useItemEdit.ts`, `DiscardDialog.tsx`
   - `focusFormField(idPrefix, name)`: focus a form field by its id. The hooks have a `focusField` of their own, which keeps its name and calls this one. 5 places: `useCollectionForm.ts`, `useItemCreate.ts`, `useItemEdit.ts`, `NewItemDialog.tsx`, `item-drawer/ItemEditor.tsx`

## Split

All in `src/lib/vault/mutations/`, each starting with `import 'server-only'`. A file imports only from files above it in this table, so there are no circular imports.

| File | Holds |
| --- | --- |
| `context.ts` | `MutationResult`, `OpenVault`, `openVault`, `openVaultForWriting`, `nowIso`, `validated`, `definedOnly`, `saveWithFreeId`, the save queue, `queued` |
| `git-steps.ts` | `describeMissing`, `assertWritable`, `stage`, `removePaths`, `movePath`, `assertNotIgnored` |
| `commit.ts` | `commitAll` |
| `auto-commit.ts` | The timers, `scheduleAutoCommit`, `cancelPendingAutoCommits`, `scheduleCommitFor` |
| `items.ts` | Create, update and delete items, `setItemFlag`, and their types |
| `assets.ts` | `writeAsset`, `createAssetItem`, `NewAssetInput` |
| `collections.ts` | Create, update and delete collections, and their types |

- The save queue is created once, in `context.ts`
- The list of waiting commits lives only in `auto-commit.ts`. A second copy would give two commits instead of one
- `mutations.ts` names each export. No `export *`

## Recording

Made with the code on `main`, before the first change. On throwaway vaults, with a production build on port 3100. Dates and commit hashes differ on every run, so they are replaced before comparing.

| What | Steps | Recorded |
| --- | --- | --- |
| Items | Create one of each type, edit, change a title, favorite, pin, delete | Files on disk, `git status`, message |
| Files | Upload an image and a file, cancel an upload, import several files | The same |
| Collections | Create, rename, add items, delete | The same |
| Commits | Commit by hand. With `autoCommit` on: one change, then several quick ones | `git log` with the files of each commit |
| Sync | Push, pull, a conflict, no remote | Message, `git log` on both sides |
| Refused | An empty title, a collection name that exists, an item changed elsewhere, a locked Git, a vault in conflict | Message, and that the disk is unchanged |
| No answer | Stop the server, then try each of the 8 places from goal 4 | Message, and where it shows |
| Keyboard | The save shortcut in the three forms, and where the focus is after an error, a save and a closed dialog | The focused element |
| Look | The dialogs with an error, at 375px and 1280px | Screenshots |

The recording stays outside the repository. If it gets lost, it can be made again from `main`, which doesn't change until this is merged.

## Found, not fixed here

From the `code-scanner` report, each checked in the code, except the last one, which the recording showed. These change behaviour, so each needs its own fix. None is critical. Lines are from commit `5ce0855`, before the split.

| Severity | Problem | Where |
| --- | --- | --- |
| Warning | Keep mine/theirs accepts a file that is no longer in conflict, and then discards its unstaged edits. An out-of-date conflict list is enough. Reproduced | `src/actions/vault.ts:279`, `src/lib/git/simple-git-service.ts:427` |
| Warning | Staging and resolving a conflict read `*`, `?` and `[ ]` in a file name as wildcards. Resolving can overwrite other files. Only files named by hand. Reproduced in Git | `src/lib/git/simple-git-service.ts:374`, `:432`, `:437` |
| Warning | A delete doesn't wait in the save queue. A favorite click just after it brings the item back. Mostly needs two tabs. Reproduced | `src/lib/vault/mutations.ts:685` |
| Warning | On Windows a file is opened through `cmd`, so a name with `&` may run as a command. Not tried on Windows. `code-notes.md` § Opening a file says no shell is used | `src/lib/vault/open-external.ts:21` |
| Warning | A link in `images/` or `files/` to another place in the vault is followed, so `.git/config` can be read through the asset address. Reproduced | `src/lib/vault/assets.ts:62` |
| Minor | A config file that exists but can't be read counts as missing, so `autoCommit` is silently off. Reproduced | `src/lib/vault/config.ts:68` |
| Minor | A failed automatic commit is only in the server log, and its text isn't cleaned like in other logs | `src/lib/vault/mutations.ts:245` |
| Minor | A Git error that DevVault doesn't recognise is not logged, so its cause is lost | `src/lib/git/errors.ts:81` |
| Minor | A failed search logs the whole error, with paths | `src/app/api/search/route.ts:22` |
| Minor | After a collection is deleted on `/collections`, the focus is sometimes on the page body instead of the main area, so Tab starts at the top. Seen in one of two recordings of the old code. Probably the button that opened the menu gets the focus just before its card goes | `src/components/dashboard/DashboardShell.tsx:130` |

The first three belong together in one fix, right after this and before phase 25. They are fixed in Fix Lost Changes (2026-12-15).

## Open Questions

Defaults stand unless changed at load:

- `callAction` differs in one case: if our own code fails after the server has answered, such as while showing the toast, the user no longer sees "Could not reach DevVault". The message would be wrong there, and no such failure is known. Accept it? Default: yes. Otherwise goal 4 is dropped. **Answered at load on 2026-12-15: yes**

## Out of Scope

- Everything in § Found, not fixed here, even when the line is being moved
- Duplicates that save little, or are not equal:
  - The discard question in two dialogs, and giving the focus back after a save in two hooks: sharing them changes the order of the hooks
  - The "needs a context" hooks (4 places, about 5 lines each)
  - The search rows in the header and the palette, the frames of the two dialogs, and the icon buttons: their class names differ
- Splitting other long files: `simple-git-service.ts`, `item-form.ts`, `useFileImport.ts`, `reader.ts`
- Reading the vault on every search: decided in phase 23a
- Names for fixed numbers, Zod for the search text, and the `commit` field that is always null: little gain

## Notes

- The reports are from 2026-12-15. The one critical problem, deleting an item also deleted other files, was fixed first (`104c5d6`)
- `context/docs/restructure-guide.md` belongs to this feature and goes in its commit. It is for one use, so it is not in `context/README.md`
- Deviations recorded during implementation:
  - The recording is a script that clicks through the app and saves messages, dialog HTML, the focus, the files, `git log`, the server log and screenshots. It runs on a separate copy of the code from `main`, with its own build, so the old and the new app can be recorded with the same steps at any time
  - It also covers a vault without Git, a config that isn't valid JSON, and an upload followed at once by a save
  - Two recordings of the old code still differ in two places: that focus, and 5 pixels of one screenshot by at most 3 of 255. The same differences with the new code are not caused by it
  - Result with the new code, recorded twice: those two differences and no others. An extra scenario, for a new page size, a discarded edit and an import with `autoCommit` on, shows none. The console of a dev server is clean
  - `scheduleAdd` is gone, as it only did what `scheduleCommitFor` does. Its two callers use that one
  - The shared functions are called `saveOnShortcut` (`save-shortcut.ts`) and `focusFormField`; `AlertText` takes `isBar`
  - Added by `/cleanup`: two comments in `import-files.ts` name their spec, and `project-overview.md` names only MiniSearch. Three functions that only tests call stay, as existing tests don't change here: `getAllCollectionIds`, `getItemsInCollection`, `toVaultRelative`
- Constraints:
  - Existing tests stay as they are. Only their import paths may change. If one fails, the change is wrong, not the test
  - Class names, texts and `aria` attributes stay the same, letter for letter
  - No hook changes its place in a component
  - `src/lib/client-boundary.test.ts` passes unchanged. `call-action.ts` imports only the type from `@/actions/vault`
  - Most hooks and components have no unit tests, so for goals 4 to 7 the recording is the main proof
- Update the paths in `context/docs/code-notes.md` § Slugs, where `createItem` moves
- Verification:
  - After each goal: `npm run typecheck`, and the tests of the files it touched
  - Goal 2: compare each moved function with the old file. Only `export` and the imports differ
  - The new tests for `call-action.ts` and `save-shortcut.ts` fail when the code is broken
  - Repeat the recording and compare: no differences
  - The console on a dev server has no errors or warnings
  - `npm run check` passes, with no fewer tests than the 1170 of today
