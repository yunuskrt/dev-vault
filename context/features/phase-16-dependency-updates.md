# Phase 16 — Dependency Updates

## Status

Completed

## Goals

- Update `simple-git` from 3.36.0 to `^4.3.0`. Version 4 stops passing Git-related environment variables to Git, so in `src/lib/git/simple-git-service.ts`:
  - `allowEnvironment` names the variables DevVault sets or users rely on (list below)
  - `allowConfig: ['merge.autoStash']`, for the one `-c` setting Sync passes. Version 4 warns about it and version 5 will block it
  - Replace the two notes above `GIT_TERMINAL_PROMPT` and `GIT_EDITOR`, which describe version 3, with one-line comments
- Create `context/docs/git-vault-notes.md` with one section, Environment: what version 4 drops, what DevVault lets through, and why. Phase 17 adds the other Git findings to this file
- A test in `src/lib/git/` that a real `git fetch` receives the variables: `GIT_SSH_COMMAND` points at a script that writes down its environment, then the test checks `GIT_TERMINAL_PROMPT` and `GIT_ASKPASS` in it
- Update `next` and `eslint-config-next` to 16.5.1, `react` and `react-dom` to 19.3.1, all pinned to exact versions as now
- Raise `zod` to `^4.6.7`, so the published package can't install a vulnerable version
- Run `npm update` for everything else inside its current range: `radix-ui`, `lucide-react`, `shadcn`, `tailwindcss`, `tailwind-merge`, `sonner`, `yaml`, `vitest`, `tsx` and the React types
- `npm audit` reports 0 vulnerabilities, development packages included
- Update the `simple-git` version in `context/docs/git-vault-architecture.md`

## Environment variables to let through

| For | Variables |
| --- | --- |
| DevVault itself | `GIT_TERMINAL_PROMPT`, `GIT_EDITOR` |
| Login | `GIT_SSH`, `GIT_SSH_COMMAND`, `GIT_ASKPASS`, `SSH_ASKPASS` |
| Network | `GIT_PROXY_COMMAND`, `GIT_SSL_CAINFO` |
| The user's Git setup | `GIT_CONFIG_GLOBAL`, `GIT_AUTHOR_NAME`, `GIT_AUTHOR_EMAIL`, `GIT_COMMITTER_NAME`, `GIT_COMMITTER_EMAIL` |

`GIT_DIR`, `GIT_WORK_TREE` and `GIT_INDEX_FILE` stay blocked: they could point DevVault at a different repository than the vault.

## Open Questions

Defaults stand unless changed at load:

- Move to ESLint 10? Default: no, stay on 9. With `eslint-config-next` 16.5.1 the React, accessibility and import plugins still don't declare support for 10. The row moves to phase 34 to be checked again before release
- Let through all variables in the table, or only the first two rows? Default: all, because version 3 passed them all and a user with a company proxy or a separate Git config would otherwise find Sync broken with no clear reason
- Update to TypeScript 7 and Vitest 5 too? Default: no. `eslint-config-next` accepts TypeScript only below 6.1, and Vitest 5 fixes nothing we need

## Out of Scope

- Using new features of the updated packages
- `simple-git`'s strict mode, which becomes the default in version 6
- `@types/node`: it stays on 20, the oldest Node version Next.js supports
- Trimming the other long comments in `simple-git-service.ts`: phase 17

## Notes

- Depends on: phase 15
- Constraints: Git behaviour is tested on real repositories, never a mock. Build order is `simple-git` first, with `npm run check` passing before the other updates, so a failure has one possible cause
- Tried on a scratch copy on 2026-12-14:
  - `simple-git` 4 alone: types pass, but finishing a rebase waits for an editor until the 20-second timeout. That is the only failing test of 536
  - The lost login variables fail no test, which is why the new one is needed
  - With six of the variables and `allowConfig` set, plus all the other updates: `npm run check` passes, `npm audit` finds 0, no warnings
- Verification:
  - `npm run check` and `npm audit`
  - The new test must fail when `allowEnvironment` is removed
  - Throwaway vault with a local bare remote, on port 3100: commit, sync, pull, push, then a rebase conflict from Keep mine to Complete merge, and an abort. Check `git log` and `git status` each time
  - Every page at 1280px and 375px against `main`: icons, menus, dialogs and the drawer, since `lucide-react` and `radix-ui` change. Differences are expected only where a package changed its own look
  - `npm run dev` starts and shows no new warnings
- **Deviations recorded during implementation**:
  - `GIT_SSH_VARIANT` added to the variables let through: it belongs with `GIT_SSH_COMMAND` for users whose SSH program isn't OpenSSH
  - `GIT_SSL_CAPATH`, `GIT_SSL_CERT` and `GIT_SSL_KEY` added in review: version 3 passed them, and a user with company certificates needs them as much as `GIT_SSL_CAINFO`
  - `experimental.agentUpgrade: false` in `next.config.ts`, not planned. From 16.4 Next.js writes a block into `AGENTS.md` telling AI agents to follow its upgrade reminders, and a reminder can stop a build that an agent runs
  - `AGENTS.md` holds the new version of the Next.js docs block. `agentRules` stays on: turning it off deletes the block, and the file with it
  - The note in `simple-git-service.test.ts` that described version 3 was replaced too
  - A dev server left running through the update returned 500 until it restarted
  - Pages aren't fully identical to `main`: `lucide-react` redrew the tick in the green "Synced" icon, about 11 pixels. Kept
