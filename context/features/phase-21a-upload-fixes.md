# Phase 21a — Upload Fixes

## Status

Completed

## Goals

The upload route already works, but nothing in the app uses it yet. These faults must go before 21b does:

- **Only DevVault may upload.** Today any website that is open in the same browser can send a file into the vault. `src/lib/same-origin.ts` compares the request's `Origin` and `Sec-Fetch-Site` with our own address, and the route answers 403 to anything else. A request without both headers, such as one from a terminal, still works
- **A file that Git ignores is refused before anything is written.** `GitService` gets `ignoredPaths(paths)`, built on `git check-ignore`. The file and its `.md` are both checked, and the message names the file and says why: it would never be committed
- **Two uploads at the same moment never share a name.** The file is created only if it doesn't exist yet, and the next free name is tried when it does. A name is free only when both the file and its `.md` are free
- **A Markdown file in `files/` is a file, not an item.** In `reader.ts`, a path that has its own `.md` beside it, such as `files/readme.md` with `files/readme.md.md`, is skipped
- **The same limits as the forms:** title, description and tags are checked as in `createItem`. The checks move out of `src/actions/vault.ts` into `src/lib/item-input.ts`, which both use. A title taken from a long file name is cut to the limit

Tests: one for each goal above in `route.test.ts`, `reader.test.ts` or the Git tests, with a real repository. Six uploads of one name at once must give six files with the right contents.

## Contract

| Case | Answer |
| --- | --- |
| Sent from another website | 403, "This upload didn't come from DevVault." |
| Ignored by Git | 400, "Git ignores `files/server.log`, so it would never be committed. Rename the file or change your ignore rules." |
| Title, description or tags over a limit | 400, with the form's own message |
| Git can't say whether a file is ignored | The upload goes on, and the server log says why |

## Open Questions

Answered at load on 2026-12-15:

- Offer to upload an ignored file anyway, with `git add -f`? **No**, always refuse, because the user wrote that rule on purpose

Default that stood at load:

- What about a file already in the vault that Git ignores? **Leave it**. Only new uploads are checked

## Out of Scope

- Any change on screen: the form is 21b, showing files is 21c
- Text items in an ignored folder. Their names can't match a rule such as `*.log`, and ignoring all of `notes/` is a choice
- A check of the asset route: another site can show an image from it, but not read it

## Notes

- Depends on: none
- Checked on 2026-12-15 against the current build, on a throwaway vault:
  - An upload with `Origin: https://evil.example` and `Sec-Fetch-Site: cross-site` was saved. Server Actions compare the two by themselves, a route handler doesn't
  - `server.log`, with `*.log` ignored: "success", and only `server.log.md` was staged
  - Six uploads named `race.txt` at once: six answers with success, two files on disk. Four were lost
  - `readme.md`: saved, and then listed under the vault's problems. A Markdown file with an item's own frontmatter would be read as that item
  - `git check-ignore` prints the ignored paths, or nothing with exit code 1, which `simple-git` doesn't treat as an error. `-z` works only with `--stdin`; our file names need no quoting. A file that Git already tracks is never reported
- The reader skips `files/a.md` only when `files/a.md.md` exists. Without the check of both names, a new file called `a` would then write its `.md` over the file `a.md`
- `ignoredPaths` only reads, so it runs outside the queue, like `conflictedPaths`
- Constraints:
  - `'use server'` files can export only async functions, so the shared checks need their own file
  - Update `context/docs/git-vault-notes.md` § Index lock: its "Known problem" is solved here
- Verification:
  - `npm test` covers all of it. Then repeat the checks above with `curl` on a throwaway vault with `git init`, never the user's own
  - `npm run check` passes
- **Deviations recorded during implementation**:
  - New items and uploads of one vault are created one at a time. Six uploads at once also got the same id, so free names alone would have hidden five of them. The queue comes from the Git queue and is now `src/lib/task-queue.ts`
  - The queues are kept on `globalThis`: a production build loads the upload route and the Server Actions as two copies, which would each have had their own
  - The upload's work moved from the route into `createAssetItem` in `mutations.ts`, which now holds the create queue. `stageVaultPaths` is gone
  - The limit messages are in `item-limits.ts`, so the forms and the server say the same. Tags of an upload are cleaned as in the form: no `#`, no repeats
  - If Git can't answer which files it ignores, the upload goes on and the error is logged, as with staging
  - A name also counts as taken when only its capitals differ, on every system: on macOS `a.txt.md` would have replaced `A.txt.md`
  - Found in review and left for a fix of its own: a new text item can replace a file that DevVault couldn't read, such as a hand-made `notes/docker.md` without frontmatter
