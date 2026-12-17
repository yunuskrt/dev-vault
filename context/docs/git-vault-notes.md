# Git Vault Notes

Measured behaviour of Git and `simple-git` that the code relies on. Comments in the code point here instead of repeating it.

The design of the vault and the Git layer is in `git-vault-architecture.md`. Where the two disagree, this file is right: it was measured later, against real repositories.

Every section except Environment was first measured on Git 2.39.3 and checked again on Git 2.54.0 on 2026-12-14. All of it still holds. The points marked **2.54.0** were first seen then, or later.

## Environment

Checked with `simple-git` 4.3.0 on 2026-12-14. Code: `src/lib/git/simple-git-service.ts`. Test: `src/lib/git/environment.test.ts`.

**What `simple-git` 4 does.** It removes every variable starting with `GIT_` before it starts Git, plus a few others such as `EDITOR`, `PAGER` and `SSH_ASKPASS`. It says nothing about it. Only the names in `allowEnvironment` get through. Version 3 passed everything on.

**The four we set ourselves:**

- `GIT_TERMINAL_PROMPT=0`: Git fails at once when a remote asks for a password, instead of waiting for one nobody can type
- `GIT_EDITOR=true`: `rebase --continue` opens an editor for the commit message. `true` exits at once, so Git keeps the message it has. Without it the rebase waits until the 20-second timeout
- `GIT_OPTIONAL_LOCKS=0`: `git status` doesn't take the index lock. See § Index lock
- `LANGUAGE=en`: Git answers in English. See § Language. It doesn't start with `GIT_`, so `simple-git` lets it through without being told

They are set on our own process, not passed through `.env()` or `-c core.editor`. `.env()` replaces the whole environment, so `PATH`, `HOME` and the SSH agent would have to be copied in, and `simple-git` then refuses to run if the copy holds any guarded variable that isn't allowed. It refuses `-c core.editor` as unsafe too.

**The ones users rely on:**

- Login: `GIT_SSH`, `GIT_SSH_COMMAND`, `GIT_SSH_VARIANT`, `GIT_ASKPASS`, `SSH_ASKPASS`. Some editors, such as VS Code, set `GIT_ASKPASS` in their terminal
- Network: `GIT_PROXY_COMMAND`, and for company certificates `GIT_SSL_CAINFO`, `GIT_SSL_CAPATH`, `GIT_SSL_CERT`, `GIT_SSL_KEY`
- Git setup: `GIT_CONFIG_GLOBAL` and the author and committer names and emails

**Left out on purpose:**

- `GIT_DIR`, `GIT_WORK_TREE` and `GIT_INDEX_FILE` could point Git at a repository other than the vault
- `GIT_SSL_NO_VERIFY` turns off certificate checks

**Also dropped:** `GIT_CONFIG_COUNT` with its numbered `GIT_CONFIG_KEY_0` and `GIT_CONFIG_VALUE_0`. They can set any Git option, and `allowEnvironment` takes exact names only. A user who needs such a setting puts it in their Git config file.

**Config settings.** `allowConfig` names `merge.autoStash`, the one setting passed with `-c`. Version 4 prints a warning for a setting that isn't listed, and the next major version blocks it.

## Language

Code: `src/lib/git/simple-git-service.ts`, `src/lib/opener.ts`. Tests: `environment.test.ts`, `open-external.test.ts`.

`errors.ts` matches Git's English text, and Git translates it. With a German Git every error became the general message, also "not a repository" and a failed login.

Git gets its translations from GNU gettext. Measured on 2026-12-17 with the gettext of Homebrew and a small German catalog:

| The user has | We add | Message |
| --- | --- | --- |
| `LC_ALL=de_DE.UTF-8` | `LC_MESSAGES=C` | German |
| `LANG=de_DE.UTF-8` | `LC_MESSAGES=C` | English |
| `LC_ALL` or `LANG`, `de_DE.UTF-8` | `LANGUAGE=en` | English |
| `LANGUAGE=de`, `LANG=en_US.UTF-8` | `LANGUAGE=en` | English |

- **`LANGUAGE` is looked at first,** so it wins over all the others. `LC_MESSAGES` loses to `LC_ALL`
- **`LC_ALL=C` sets more than the messages,** such as which letters a program knows. `LANGUAGE` is only about translations
- **An opened file or browser must not get it.** On Linux `xdg-open` hands its environment to the app, which would then be in English, so `opener.ts` takes it out. The user's own `LANGUAGE`, if there was one, is lost there, and the app falls back to `LC_ALL` or `LANG`
- **Apple's Git has no translations,** so the test with a German Git skips on a Mac. CI installs `language-pack-de` on Linux, and there the test has to run

## Conflict sides

A conflicted file has two versions in Git's index: stage 2 (`--ours`) and stage 3 (`--theirs`). Which one is the user's own work depends on what Git was doing:

| State | Marker in `.git/` | Stage 2 | Stage 3 | Mine |
| --- | --- | --- | --- | --- |
| `git merge` | `MERGE_HEAD` | mine | incoming | 2 |
| `git cherry-pick` | `CHERRY_PICK_HEAD` | mine | picked commit | 2 |
| `git revert` | `REVERT_HEAD` | mine | the version before the reverted commit | 2 |
| `git rebase origin/main` | `rebase-merge/` | other computer | mine | 3 |
| Autostash could not be restored | none | other computer | mine | 3 |

**Stage 2 is always the HEAD side.** A merge, cherry-pick or revert applies something on top of our branch, so HEAD is ours. A rebase checks out the remote's commits and replays ours on top, so HEAD is theirs.

The last row is the trap. Nothing is in progress and there is no marker, but the sides are swapped as in a rebase. A rule that only asks "is this a rebase?" would delete the user's uncommitted work when they press Keep mine.

- **What DevVault does:** `conflict-sides.ts` turns "mine" and "theirs" into a stage, and treats "no operation" like a rebase. The rest of the code says "mine" or "theirs", never "ours"
- **Only for a file in conflict.** On any other file `git checkout --ours` takes the version in the index and throws away newer edits, and the path `.` does that for the whole vault. `resolve` looks at the list of conflicts first, inside the Git queue
- **Corrects** `git-vault-architecture.md` § 5.7, which uses `--ours` for the local version
- **Tests:** `conflict-sides.test.ts` holds the table. `conflicts.test.ts` repeats the rebase, merge and autostash rows on real repositories. Don't change either by reasoning: measure with `git show :2:<file>` and `git show :3:<file>`

## Autostash

`--autostash` puts uncommitted edits aside, pulls, then restores them. If the same file changed on both sides, the restore conflicts. Git then:

- prints "Applying autostash resulted in conflicts" and **exits 0**
- leaves the file in conflict, with no operation in progress
- keeps the stash, the only clean copy of the user's edit
- refuses the next pull: "Pulling is not possible because you have unmerged files"

This happens on a fast-forward, on a rebase, and at the end of `git rebase --continue`. A fast-forward doesn't read `--autostash`: without `-c merge.autoStash=true` Git refuses with "Your local changes to the following files would be overwritten by merge".

- **What DevVault does:** Sync reads the status after every pull, even a successful one, and reports a conflict instead of success. It doesn't push in that case. Complete merge reads the status afterwards for the same reason. Abort isn't offered, because the only thing to undo would be the user's own edit
- **Tests:** `sync.test.ts`, "reports a conflict when the rebase succeeds but the autostash cannot reapply" and the fast-forward one after it. `conflicts.test.ts`, "reports nothing-to-continue after an autostash restore" and "reports a conflict of the uncommitted edit that comes back last"

## Operation in progress

A paused rebase leaves a folder: `rebase-merge/`, or `rebase-apply/` with the older backend and `git am`. A merge, cherry-pick or revert leaves `MERGE_HEAD`, `CHERRY_PICK_HEAD` or `REVERT_HEAD`.

`REBASE_HEAD` is not a marker. It names the commit being replayed. **2.54.0:** it stays behind after a conflicted rebase is finished, so reading it would show "Rebase paused" forever. Abort removes it.

In a worktree or submodule `.git` is a file that says `gitdir: <path>`, and the markers are in that folder.

- **What DevVault does:** `repo-state.ts` looks for the folders and the three `_HEAD` files, and follows `gitdir:`. It reads files instead of starting Git, because it runs on every page
- `sync` also looks for a paused rebase when a pull fails. No known case pauses one without leaving a conflict, and a commit that the remote already has is skipped without a pause, so no test covers it
- **Corrects** `git-vault-architecture.md` § 9, point 7, which suggests `REBASE_HEAD`
- **Tests:** `repo-state.test.ts`

## Unreadable files

Git writes its conflict markers into the file itself. They often land in the frontmatter, which is then no longer valid YAML. The item doesn't load, so it is missing from the list of items although its file is there.

- **What DevVault does:**
  - Before it says "no longer exists", `describeMissing` looks for a conflicted file named after the id, and names it instead. If other files are in conflict, the message says so, because an image or file is named after its asset and can't be matched
  - A new item or title gets a name that is free on disk, so a conflicted file is never replaced: `code-notes.md` § Slugs. One side of a conflict may have deleted the file. Then the name looks free, so a new item or collection checks for a conflict on the chosen path as well
- **Tests:** 'says "conflict", not "no longer exists", when the file will not parse' in `mutations/kept-files.test.ts`

## Index lock

Git holds `.git/index.lock` while it changes the index. A second command that needs it fails at once with "Unable to create '.git/index.lock': File exists". It doesn't wait.

| Command | With a lock held by someone else | Takes the lock itself |
| --- | --- | --- |
| `add`, `rm`, `commit` | fails | yes |
| `status` | works | yes, when it refreshes the index. Never with `GIT_OPTIONAL_LOCKS=0` |
| `log`, `show`, `rev-list`, `ls-files --unmerged`, `check-ignore`, `remote` | works | no |

`git status` is the surprising one. It never fails because of a lock, but by default it can make another command fail.

- **What DevVault does:**
  - `queue.ts` runs every write to a vault one after another. A retry would only hide the problem
  - The queue is kept on `globalThis` (`task-queue.ts`). A production build of Next.js loads route handlers and pages as two copies of the same module, so a plain variable would give an upload and a save a queue each. The timer for automatic commits is still one per copy: an upload and a save within five seconds may become one commit with the message of the first
  - New items, uploads, edits and deletes have a queue of their own, around the Git one. Two at once would find the same id or file name free, and two edits of one item would each write back what they read: a favorite and a pin set together kept only one. A favorite right after a delete brought the item back
  - Before a write it looks for a lock left by another program. Older than 30 seconds, it is probably from a crash, and the message says which file to delete
  - The conflict check before each save uses `ls-files --unmerged`, because it runs outside the queue. It never takes the lock, with or without `GIT_OPTIONAL_LOCKS=0`. `-z` keeps Git from changing names that hold quotes or line breaks
- **Tests:** `queue.test.ts`, `conflict-guard.test.ts`, and "does not write the index, and so never takes the lock" in `conflicts.test.ts`

**Why `GIT_OPTIONAL_LOCKS=0` is set.** The sidebar reads the status outside the queue, on every page. Without the setting, 98 of 450 writes failed when 3 status reads ran beside every 3 writes. With it, none did. The price is that `status` can't save its refresh: in a vault of 2,000 files that were all touched without a change, a read took about 50 ms instead of 17.

**A save doesn't fail because of Git.** Another program, such as an editor's Git panel, can still hold the lock. By the time DevVault stages a file it is already on disk, so a staging error is logged and the save counts as a success. Reporting it as an error made people save again, which created a second copy. Commit stages everything that changed, and reports its own errors.

- A delete or a title change starts with `git rm` or `git mv`. If Git refuses, nothing has changed yet, so the error is shown. Deleting a collection removes its file before it changes the items, for the same reason
- **A file that Git ignores** is refused before it is uploaded, because it could never be staged. DevVault asks `git check-ignore` about the file and its `.md`, so both are safe to write. If the question itself fails, the upload goes on and the error is logged. An ignored file that is already in the vault is left alone, and so is a text item in an ignored folder: it is saved, and only the server log says that it isn't in Git
- If the disk refuses a write halfway through deleting a collection, the collection is gone and some items still list it. Trying again says it no longer exists. Accepted: a held lock is far more likely than a full or read-only disk
- **Tests:** "is never broken by a status read running beside it" in `write-methods.test.ts`, "while another program holds the Git lock" in `mutations/safe-writes.test.ts`, and the same case in the upload route's test

## Staging and renames

- **`git add -A` is never used.** The vault is the user's repository and may hold other files. DevVault stages only the paths it manages
- **A path that `git rm` removed can't be added.** It is in neither the folder nor the index, so `git add` fails with "pathspec did not match any files" and stages nothing. The same goes for the old path after `git mv`. A file deleted by hand is different: there `git add` records the deletion
- **`git rm` is all or nothing.** One untracked path makes it refuse the whole list. An image and its `.md` file can be such a pair, so DevVault removes one path at a time
- **`git rm` and `git mv` fail on an untracked file,** each with its own message. That is normal for a file the user added by hand. A file that is staged but not committed is tracked, so both work on it. The code is `UNTRACKED_PATH`, and the file is deleted or renamed without Git
- **`git rm` reads a path as a pattern.** `git rm 'notes/a*.md'` also removes `notes/ab.md`, and `?` and `[ ]` work the same way. `git add`, `git checkout` and `git status` read patterns too, so DevVault puts `:(literal)` before the path for all four. `git mv` takes the name as it is. So does `git check-ignore`, which refuses `:(literal)`
- **A rename is in its own list.** `simple-git` reports it in `renamed`, and in none of `staged`, `created` or `deleted`. Changing a title renames the file, so this is common
- **`simple-git` doesn't throw on an empty commit.** The result says that nothing was committed, so the code has to look
- **Tests:** `write-methods.test.ts`, "leaves files alone that the name matches as a pattern" in `conflicts.test.ts`, "commits a rename" in `mutations/commit.test.ts`, and in `mutations/items.test.ts` "stages the tracked half of a mixed batch" and "leaves files alone that the name matches as a pattern"

## Sync counts

The number of commits to push is normally "ours minus `origin/<branch>`". On the first push of a branch `origin/<branch>` doesn't exist, and Git fails with "bad revision".

- **What DevVault does:** it then counts the commits that are in none of the remote's branches (`--not --remotes=origin`). Counting the whole branch once reported "Pushed 12 commits" for one new note. For an empty remote the whole history is the right answer
- **Test:** `sync.test.ts`, "counts only what the remote lacks when pushing a new branch"

**A clone of an empty repository** follows `origin/main` before that branch exists. `git status` shows it as `[gone]`, with 0 commits ahead and 0 behind, so Sync said "up to date" and never pushed (**2.54.0**, found on 2026-12-16).

- **What DevVault does:** when both counts are 0, `status()` asks for `@{upstream}`. If it isn't there, the branch counts as never pushed. The extra call takes about 10 ms
- **Test:** `sync.test.ts`, "pushes the first commit of a clone that was empty"

**Every commit can be on another branch of the remote** while our own branch isn't there. The count is then 0, but the branch still has to be pushed, or the next clone doesn't get it.

- **What DevVault does:** it pushes the branch and reports "Already up to date", because no commit was new to the remote
- **Test:** `sync.test.ts`, "brings back a branch that was deleted there"

## A replaced remote

A repository can be deleted and made again at the same address, or its history rewritten with a force push. All of this was measured on **2.54.0** on 2026-12-17, with DevVault 0.1.0.

**`git pull --rebase` drops commits.** It looks in the reflog of `origin/main` for the commit where our work left the remote's branch, the "fork point". Our commits before that point count as the remote's, so if the new history lacks them, Git takes it that they were removed on purpose and leaves them out. It exits 0. A vault with two synced notes held only `README.md` after the repository was made again with one.

| Command | Keeps every commit |
| --- | --- |
| `git pull --rebase --autostash` | No |
| `git -c rebase.forkPoint=false pull --rebase` | No |
| `git rebase --no-fork-point --autostash origin/main` | Yes |

- **What DevVault does:** Sync fetches, then runs the last one. Conflicts, the paused state and the autostash work as they did with `pull`
- **What follows from it:** a note that another computer removed by rewriting the history comes back. A note deleted by a normal commit stays deleted
- **A second computer** finds its own commits there already, once the first one has filled the repository again. The rebase leaves them out, so Sync counts again before it pushes. Test: "counts no push when another computer filled it again first"
- **Getting notes back after 0.1.0:** the commit before "pull --rebase --autostash (start)" in `git reflog` has them. Git may clear it after 30 days. The steps are in `CHANGELOG.md`

**`git fetch` keeps branches that are gone.** After the repository was made again, empty, or `main` was deleted there, the old `origin/main` stayed. Sync compared with it and said "Already up to date".

- **What DevVault does:** it fetches with `--prune`. The upstream is then gone, so the branch counts as never pushed. See § Sync counts

**The remote to fetch from is the one the branch follows.** `git pull` finds it by itself, `git fetch origin` doesn't. With `origin` and a second remote that `main` follows, the comparison used an old copy.

- **What DevVault does:** it reads `%(upstream:remotename)`, then falls back to `origin`, then to the first remote. Settings shows and changes the same one (`remote-in-use.ts`)

**Tests:** `sync.test.ts`, "sync — a remote whose history was replaced" and "sync — two remotes"

## Changing a remote

Measured on **2.54.0** on 2026-12-17. Code: `src/lib/git/remote.ts`. Tests: `remote.test.ts`.

- **`git remote set-url` isn't enough.** It leaves a separate push address (`remote.<name>.pushurl`) alone, so pushes go on to the old repository, and it fails when the remote has several addresses. DevVault removes `pushurl` first, then replaces every `url`
- **`git status` compares with the old repository** until the next fetch, so the sidebar would say "Synced". DevVault deletes `refs/remotes/<name>/`, then fetches. If that fetch fails, the sidebar says "Not pushed"
- **A commit of another computer that was fetched but never pulled** is only in those refs. Change and Remove say so first
- **Git changes and removes a remote during a paused rebase.** DevVault refuses it
- `git remote remove` keeps commits, branches and uncommitted edits. It also removes which branch follows the remote

**Is it the same vault?** `ls-remote` gives commits, but a repository that is ahead has ones we don't know. Two histories that share any commit also share a first commit, so DevVault looks for ours (`rev-list --max-parents=0`) among all of theirs. A shallow clone gives its oldest commit there, which isn't a first commit of the remote.

- It fetches into an empty repository in a temp folder. In the vault, a wrong address would leave another project's files in `.git`, and `--filter` would turn the vault into a partial clone
- The temp repository isn't bare: with `safe.bareRepository = explicit`, Git refuses to work in one
- It sees none of the vault's own settings, nor an `includeIf "gitdir:"` for the vault's folder, such as an SSH key for one account. `ls-remote` in the vault then works and the fetch doesn't. `connection-config.ts` copies `core.sshCommand`, `core.askPass`, `core.gitProxy`, `ssh.*`, `credential.*`, `http.*` and `url.*`
- They go into its config file, not into arguments, as other programs can see those and a header can hold a token. The user's own settings count there too, so lists are cleared first: a header sent twice can be refused
- Don't ask it for a single commit, such as with `cat-file -e`. After a fetch with `--filter`, Git asks the server for one that is missing
- `--filter=tree:0` asks for commits without files. A server that can't do that sends everything

## Adding a remote back

After `git remote remove` and `git remote add`, no branch follows the remote. `git status` then knows no upstream, and 0.1.1 counted only what we had and the remote didn't: with none, Sync said "Already up to date" while it was behind.

- **What DevVault does:** after a fetch, a branch that follows nothing starts to follow the one of the same name there, if they share history. With another history nothing changes: the push fails
- **Tests:** `sync.test.ts`, "sync — a remote added back by hand"

## Sidebar states

Code: `src/lib/git-panel.ts`, `src/lib/vault-alerts.ts`. Tests: `git-panel.test.ts`, `vault-alerts.test.ts`.

Several states can be true at once: a branch can have uncommitted changes and be ahead and behind. The panel shows the first one that applies:

1. **Paused,** before conflicts: until the rebase or merge ends, nothing can be committed. Abort is the way out
2. **Conflicts**
3. **Uncommitted changes**
4. Ahead and behind, ahead, behind, no upstream, or up to date

Four details are easy to get wrong:

- **The count must be what Commit commits.** `git status` also lists files that DevVault doesn't manage, such as `.DS_Store`. Counting them once showed "1 uncommitted", and Commit then said there was nothing to commit. Both use `isVaultManagedPath` now. For the same reason the panel doesn't ask whether Git is clean
- **During a rebase the branch is called `HEAD`,** because no branch is checked out. The panel never shows that name
- **"No remote" and "never pushed" look the same in `git status`:** neither has an upstream. The first needs `git remote add`, the second only a click on Sync. `hasRemote` tells them apart
- **A rebase stays paused after its last conflict is resolved.** The operation has to be reported even when no file is in conflict, or the Abort button disappears

## Reading errors

`simple-git` passes on Git's text and no error code, so `errors.ts` matches the text. Anything it doesn't know gets a general message, never Git's own text.

The order of the patterns matters:

- **Login before network.** Over HTTPS a rejected login can print "unable to access" as well, which is also what a dead network prints. Matched the other way round, the user would check their network when the problem is their token
- **"Could not read from remote repository" is in no pattern.** Over SSH, Git prints it for a rejected key and for a dead host
- **A repository that is gone has two texts.** A folder "does not exist", and a host that answers 404 over HTTPS gives `repository '<address>' not found`, with the address in the middle. Found on 2026-12-17
- **"Not a git repository" before "untracked file".** If a message holds both, the missing repository is the real problem

Git can print a login from the remote's address. **2.54.0:** it now removes it from most messages, but not from all. With a token used as the username it still prints `could not read Password for 'http://<token>@host'`.

- **What DevVault does:** `redactCredentials` removes everything before the `@` in an address with `://`, even a harmless `ssh://git@`, because a token can't be told apart from a name. The short form `git@host:path` holds no secret and stays as it is
- **Tests:** `errors.test.ts`, and "never lets a credential in the remote URL reach the message" in `sync.test.ts`

### Refusals that look like success

`simple-git` throws only when Git fails and writes to stderr. Two refusals of `--continue` exit 1 and write only to stdout, so nothing is thrown and the operation is still paused (**2.54.0**):

- **A rebase with an edit that isn't staged:** "You must edit all merge conflicts and then mark them as resolved using git add"
- **A revert with nothing left to commit,** after Keep mine: only the text of `git status`, which names `git revert --skip`

A cherry-pick with nothing left stops too, but says so on stderr. A rebase drops such a commit itself.

- **What DevVault does:** `continueOperation` checks afterwards that the operation is over. If not, the message names the command that helps: `git add`, or `git revert --skip`
- **Tests:** "still fails when Git stops for another reason" and "says how to end a … that has nothing left" in `conflicts.test.ts`

## Vault `.gitignore`

The vault's `.gitignore` ignores everything, then allows what DevVault owns. Git never looks inside an ignored folder, so a file in it can't be allowed on its own:

| Rules | `.devvault/config.json` |
| --- | --- |
| `/*` and `!/.devvault/config.json` | ignored |
| `/*` and `!/.devvault/` | tracked |

- **What DevVault does:** `layout.ts` allows the folder, then ignores `.devvault/cache/` again. The file is generated from the same list that decides what Commit stages, so a new item type can't be saved and then never committed
- It has no effect on files Git already tracks
- **Tests:** `layout.test.ts`, which asks `git check-ignore`
