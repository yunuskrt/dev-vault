# Fix — Git Lock Makes a Finished Save Look Failed

## Status

Not Started

## Goals

Stop DevVault from causing the error:

- In `src/lib/git/simple-git-service.ts`, set `process.env.GIT_OPTIONAL_LOCKS = '0'` beside the other two variables, and add the name to `ALLOWED_ENVIRONMENT`
- A test on a real repository: status reads running beside queued writes never make a write fail
- Add `GIT_OPTIONAL_LOCKS` to the variables checked in `src/lib/git/environment.test.ts`

Handle it when another program causes it, such as an editor's Git panel:

- In `src/lib/vault/mutations.ts`, a save whose file is written counts as a success even if staging then fails. The failure is logged on the server. The item shows as uncommitted, and the Commit button stages it later
- In `src/app/api/items/upload/route.ts`, the same goes for an upload: the image and its `.md` file both stay. If creating the item fails before the `.md` file is written, the image is still removed
- Tests with a lock file in place: creating, updating and uploading succeed and leave the right files; a delete still fails and changes nothing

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
- To reproduce the first cause, change the time of about 40 tracked files before each round. Git takes the lock only when the index needs a refresh
- With the variable set, `status` doesn't save its refresh, so it may repeat some work until the next write. Check that a page is not slower on the seeded vault
- Verification:
  - The new test fails without the variable and passes with it, several runs in a row
  - `npm run check`
  - On a throwaway vault on port 3100: pin items and commit while reloading pages, with no "in progress" message
  - Same vault, with `.git/index.lock` created by hand: pin an item. It works, and the item counts as uncommitted. Remove the lock and commit
