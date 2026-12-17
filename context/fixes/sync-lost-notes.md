# Fix — Sync Lost Notes

## Status

Completed

## Goals

Sync never removes a note that this computer has, and never says that everything is synced when the remote doesn't have it. Found on 2026-12-17 in 0.1.0, while trying the release. It goes out as 0.1.1.

- **No commit is dropped when the remote's history was replaced** (`src/lib/git/simple-git-service.ts`, `sync`). `git pull --rebase` looks up where the remote's branch used to be, its "fork point", and leaves out our commits that were there. So when a repository is made again with a README, or another computer pushes with force, Sync deletes the notes it had pushed before and reports success. All our commits are kept instead
- **A remote that lost our branch gets it again.** When the repository was made again, empty, or the branch was deleted there, `git fetch` leaves the old `origin/main` in place. Sync compares with that and says "Already up to date". It pushes the branch and says how many commits it pushed
- **"Could not reach the remote" names the other cause:** the repository may have been deleted, renamed or moved. Git hosts say "not found" for a private repository without a login too
- **Tests on real repositories,** in `src/lib/git/sync.test.ts`, each proved with `npm run break`:
  - Made again with a README: nothing new here, and one new note here
  - Made again, empty: nothing new here, and one new note here
  - The branch deleted there, another one left
  - Rewritten with a force push from another computer
  - The normal cases stay as they are: pulled, pushed, diverged, conflicts, uncommitted edits
- **Release 0.1.1,** as in `context/docs/release-manual-testing.md`, Parts 4 to 7:
  - The version in `package.json` and `package-lock.json`
  - `CHANGELOG.md`, "Fixed": what could go wrong in a user's words, and how to get the notes back from the Git history
  - The user publishes it; then the tag `v0.1.1` and a GitHub release

## Open Questions

Defaults stand unless changed at load:

- **A note that another computer removed by rewriting the history comes back. Is that right?** Default: yes, because keeping a note too many is better than losing one. A note deleted in the normal way stays deleted
- **Does Sync ask before it pushes a whole vault to a repository that lost it?** Default: no, because the address is the one the user chose, and Sync means "make both the same"
- **Is 0.1.0 marked as deprecated on npm after 0.1.1 is out?** Default: yes, the user runs `npm deprecate`, so that anyone who installs 0.1.0 sees a warning. Nothing is removed from npm

## Out of Scope

- Changing or removing a remote in the app, and naming it in the README: its own feature, right after this one
- A warning in the sidebar before Sync is clicked: the sidebar reads only this computer, so it can't know
- Bringing lost notes back automatically

## Notes

- Decided at load on 2026-12-17: the Sync bugs alone, so that 0.1.1 is out sooner
- Measured on 2026-12-17 with the 0.1.0 from npm and Git 2.54, on throwaway vaults with local remotes:
  - Made again with a README, two synced notes: Sync said "Pulled 1 commit and pushed 2 commits", and the vault held only `README.md`. With one new note more, only that one stayed
  - The lost notes were still in the Git history: `git reflog` names the commit before "pull --rebase (start)"
  - Made again, empty: "Already up to date", and nothing on the remote. With one new note, everything was pushed
  - The branch deleted there: "Already up to date"
  - `git -c rebase.forkPoint=false pull --rebase` still lost the notes. `git rebase --no-fork-point --autostash origin/main` kept them all
- Constraints:
  - Real repositories in temp folders, never a mock. Never the user's vault
  - A rebase that stops on a conflict still gives the same paused state: `context/docs/git-vault-notes.md` § Autostash and § Operation in progress
  - The findings go in `git-vault-notes.md`, with a one-line comment in the code that points there
- Verification:
  - The measured cases above, again with the fixed package
  - `npm run verify`, `npm run test:package`, green CI on all three systems, then the install from npm
- Deviations recorded during implementation:
  - A branch deleted on the remote is pushed again, but Sync says "Already up to date" when another branch there has every commit: none was new to the remote
  - For the same reason, a branch that was never pushed is now pushed even without new commits. 0.1.0 skipped it
  - Added: Sync fetches from the remote that the branch follows, not always `origin`. `git pull` did that by itself, the new `git rebase` doesn't
  - Added: Sync on a vault that isn't on a branch now says so. The check existed, but `simple-git` calls that state `HEAD`, so 0.1.0 said "Already up to date" or gave a general Git error
  - Added after the review: that message says to run `git switch -c <name>`. With the old advice, `git checkout main` took a new note out of the folder
  - Added after the review: Sync counts the commits again after the rebase, so it no longer says that it pushed commits which the remote already had
  - Added after the review: a Sync that fails refreshes the page too, as the fetch may have changed what the sidebar should say
- Released on 2026-12-17 as 0.1.1, from `f2b28bb`:
  - CI was green on Ubuntu, Windows and macOS for that commit
  - Installed from npm in a temp folder: the notes stayed after the repository was made again with a README, the whole vault was pushed after it was made again empty, and the app started
  - The tag `v0.1.1` and the GitHub release are out, and 0.1.0 is deprecated on npm
  - Not tried: a real GitHub repository that was deleted and made again. Local bare repositories stood in for it
