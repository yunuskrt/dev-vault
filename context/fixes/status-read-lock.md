# Fix — Git Lock Makes a Finished Save Look Failed

## Status

Completed

## Goals

Stop DevVault from causing the error:

- In `src/lib/git/simple-git-service.ts`, set `process.env.GIT_OPTIONAL_LOCKS = '0'` beside the other two variables, and add the name to `ALLOWED_ENVIRONMENT`
- A test on a real repository: status reads running beside queued writes never make a write fail
- Add `GIT_OPTIONAL_LOCKS` to the variables checked in `src/lib/git/environment.test.ts`

Handle it when another program causes it, such as an editor's Git panel:

- In `src/lib/vault/mutations.ts`, a save whose file is written counts as a success even if staging then fails. The failure is logged on the server. The item shows as uncommitted, and the Commit button stages it later
- In `src/app/api/items/upload/route.ts`, the same goes for an upload: the image and its `.md` file both stay. If creating the item fails before the `.md` file is written, the image is still removed
- In `deleteCollection`, remove the collection's file before rewriting its items. Today it is the other way round, so when a lock blocks the removal the collection stays and its items have already lost it
- Tests with a lock file in place: creating, updating and uploading succeed and leave the right files. Deleting an item or a collection, and changing a title, fail and change nothing

Docs:

- Update `context/docs/git-vault-notes.md`: the variable in § Environment, and the known problem in § Index lock becomes what DevVault does

## Open Questions

Defaults stand unless changed at load:

- Which staging errors should a save ignore? Default: all Git errors, because the file is safe on disk in every case and Commit stages it again. A problem that stays, such as a missing identity, still shows up at Commit

## Out of Scope

- The check for a leftover lock looks in `<vault>/.git/`, which is the wrong place in a Git worktree. Git itself still refuses, so only the hint about which file to delete is lost
- Putting status reads in the write queue: every page would wait for the write in progress
- Changing the conflict check before a save. It uses `ls-files --unmerged` and takes no lock

## Notes

- Depends on: 17a, which holds the notes this fix updates. Build it before 17b
- Cause: the sidebar reads the status outside the write queue. `git status` takes `.git/index.lock` when it refreshes the index, and a write that sees the lock stops with "Another Git operation is in progress"
- Measured on Git 2.54.0 on 2026-12-14, with 3 reads beside every 3 writes:

| Case | Writes that failed, of 450 |
| --- | --- |
| As today | 98, and 96 on a second run |
| No reads | 0 |
| `GIT_OPTIONAL_LOCKS=0` | 0 |

- What the user sees today, tested with a lock file in place on 2026-12-14:
  - Creating a note shows "Try again in a moment", but the note is saved. Trying again makes `lock-test-2.md` beside `lock-test.md`
  - An upload shows the same message, deletes the image and leaves `pic.png.md` behind
  - A delete shows the message and changes nothing, which is right: `git rm` comes first
- Found by reading the code at load, not tested yet: deleting a collection, as above. A title change runs `git mv` first, so it already fails without changing anything
- To reproduce the first cause, change the time of about 40 tracked files before each round. Git takes the lock only when the index needs a refresh
- With the variable set, `status` doesn't save its refresh, so it may repeat some work until the next write. Check that a page is not slower on the seeded vault
- Verification:
  - The new test fails without the variable and passes with it, several runs in a row
  - `npm run check`
  - On a throwaway vault on port 3100: pin items and commit while reloading pages, with no "in progress" message
  - Same vault, with `.git/index.lock` created by hand: pin an item. It works, and the item counts as uncommitted. Remove the lock and commit
- **Deviations recorded during implementation**:
  - The collection bug was real: the new test failed before the fix
  - The test "does not write the index" in `conflicts.test.ts` expected `status` to write it. It now expects the opposite, and runs Git once without the setting to prove the check works
  - Speed: with 2,000 files all touched without a change, a status read takes about 50 ms instead of 17. Accepted
  - The default for the open question was not fully right: a file hidden by the user's own ignore rules can't be staged, and that does not show up at Commit either. Recorded in the notes
  - Added on request: a broken `.devvault/config.json` was read only after the file was written, so a save reported an error although it had worked, and trying again made a copy. Every change now reads the config first and refuses before it writes anything. Commit doesn't read it, so it still works
  - The verification above says to pin items in the browser, but nothing in the app pins, creates, edits or deletes items until phases 19–22. Uploads over HTTP stood in for it, with real page loads and the real Commit and Sync buttons. Pin, create, update and delete are covered by tests on real repositories
  - Measured on port 3100 on 2026-12-14: 40 uploads during 458 page loads all worked, while file times kept changing
  - Found at review: an ignored file, such as `server.log`, uploads without an error, but Commit saves only its `.md` file. Before the fix it showed an error and left the `.md` file behind, so it never worked. Left for phase 21, with a row in `context/todo.md`
  - Found at review: with the new order in `deleteCollection`, a disk error halfway leaves items that list a collection that is gone. Accepted and recorded in the notes
  - Found at review: comments in `mutations.ts`, `simple-git-service.ts` and `types.ts` still say that a status read takes the lock. 17b rewrites them
