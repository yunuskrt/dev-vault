# Phase 17a — Findings Doc and Imports

## Status

Completed

## Goals

- Add the Git findings that now live only in code comments to `context/docs/git-vault-notes.md`, one `##` section each (list below). Each says what Git does, what DevVault does about it, and which test covers it
- Check every finding again on the installed Git before writing it down. The comments were measured on 2.39.3; this machine has 2.54.0. Record the version, and any behaviour that changed
- Create `context/docs/code-notes.md` for the findings that aren't about Git (list below)
- Add an alias `@scripts/*` for `scripts/` to `tsconfig.json` and `vitest.config.mts`: 6 test imports reach the seed scripts with `../../scripts/`
- Change the 32 relative imports in 18 files to `@/` or `@scripts/`
- Turn on `no-restricted-imports` in `eslint.config.mjs` for `src/`: an import starting with `./` or `../` is an error, apart from a component's own `.module.css` and `globals.css`
- Add both docs to the list in `context/README.md`, and `@scripts/` to the Imports section of `context/coding-standards.md`

No comment is changed in this spec.

## Findings to save

`git-vault-notes.md`:

| Section | What | Now in |
| --- | --- | --- |
| Conflict sides | The measured table of which stage is "mine" in a merge, rebase, cherry-pick, revert and failed autostash. Stage 2 is always the HEAD side | `conflict-sides.ts` |
| Autostash | Pull exits 0 even when restoring the user's edits conflicts; no operation is left in progress; Git keeps the stash; the next pull refuses. Fast-forward needs `merge.autoStash` | `simple-git-service.ts`, `sync.test.ts` |
| Operation in progress | Read the `rebase-merge/` and `rebase-apply/` folders, never `REBASE_HEAD`. In a worktree `.git` is a file | `repo-state.ts` |
| Index lock | Which commands take `index.lock`, why writes are queued, why the conflict guard uses `ls-files --unmerged`, when a lock counts as stale | `queue.ts`, `simple-git-service.ts` |
| Staging and renames | No `git add -A`; staging a path already removed fails; `git rm` refuses a whole batch for one untracked path; a rename is in none of `staged`, `created`, `deleted` | `mutations.ts`, `types.ts` |
| Sync counts | First push compares with every remote ref, or it reports the whole history | `simple-git-service.ts` |
| Reading errors | Git gives only text; login errors are matched before network errors; addresses are redacted | `errors.ts` |
| Vault `.gitignore` | Git can't re-include a file whose parent folder is ignored | `layout.ts` |

`code-notes.md`:

| Section | What | Now in |
| --- | --- | --- |
| Opening a file | The command must be written out in each branch, or Turbopack traces the whole project; no shell; Windows `start` needs an empty title | `open-external.ts` |
| Server and browser | A `'use server'` file ends the import chain; why tests replace `server-only` | `client-boundary.test.ts`, `vitest.config.mts` |
| Slugs | `taken` must depend on the candidate, or the loop blocks the whole server | `writer.ts`, `mutations.ts` |
| Serving assets | Three checks, the last against links that leave the vault | `assets.ts` |
| UI libraries | Radix `SelectValue` is blank in server HTML without a child; `tailwind-merge` drops an override silently | `SortSelect.tsx`, `ConflictDialog.tsx` |

A finding already explained in full in `git-vault-architecture.md` gets a link to it, not a copy. `feature-history.md` is an archive: don't point to it and don't edit it.

## Open Questions

Defaults stand unless changed at load:

- A separate `code-notes.md`, or everything in `git-vault-notes.md`? Default: separate, because Radix and Turbopack have nothing to do with Git
- An alias for `scripts/`, or let tests import it relatively? Default: the alias, so the rule has no exception to remember. Tried on a scratch copy: types pass, and so do the 202 tests in the vault and sidebar files

## Out of Scope

- Trimming comments and the comment rule: 17b and 17c
- Changing Git behaviour. If a finding is no longer true on 2.54.0, record it and report it

## Notes

- Depends on: phase 16
- Two comments contradict each other: `queue.ts` says `status` takes no lock, `simple-git-service.ts` says it can, because it refreshes the index. A test supports the second. Measure it and save only the right one
- Seen in phase 16: Git 2.54.0 leaves `REBASE_HEAD` behind after a conflicted rebase is finished, which supports reading the folders instead
- The rule was tried on a scratch copy: it finds exactly the 32 imports and accepts CSS modules and `globals.css`
- Verification:
  - Each Git finding is measured in throwaway repositories under a temp folder, never in the user's vault
  - `npm run check` passes
  - Add `import x from './y'` to a file: lint fails. Remove it
  - `DEVVAULT_PATH=<temp>/vault npm run seed` still works
- **Deviations recorded during implementation**:
  - All Git findings still hold on 2.54.0. First seen there: `REBASE_HEAD` also stays after a rebase is finished, and Git hides the login in most messages but not all
  - The contradiction: `git status` never fails because of a lock, but it takes one when it refreshes the index. Both comments were half right
  - **Problem found, not fixed:** the sidebar's status read can make a save report "Another Git operation is in progress" although the file is written, so trying again makes a copy. In a stress test 98 of 450 writes failed, and none with `GIT_OPTIONAL_LOCKS=0`. Recorded in `git-vault-notes.md` § Index lock, and fixed separately right after this spec: `context/fixes/status-read-lock.md`
  - Two statements in `git-vault-architecture.md` are wrong (§ 5.7 `--ours`, § 9 `REBASE_HEAD`). The notes correct them; the design document is unchanged
  - The findings in `code-notes.md` were checked again too, because phase 16 updated Next.js, Radix and `tailwind-merge`. All still hold
