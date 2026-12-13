# Git Vault Notes

Measured behaviour of Git and `simple-git` that the code relies on. Comments in the code point here instead of repeating it.

## Environment

Checked with `simple-git` 4.3.0 on 2026-12-14. Code: `src/lib/git/simple-git-service.ts`. Test: `src/lib/git/environment.test.ts`.

**What `simple-git` 4 does.** It removes every variable starting with `GIT_` before it starts Git, plus a few others such as `EDITOR`, `PAGER` and `SSH_ASKPASS`. It says nothing about it. Only the names in `allowEnvironment` get through. Version 3 passed everything on.

**The two we set ourselves:**

- `GIT_TERMINAL_PROMPT=0`: Git fails at once when a remote asks for a password, instead of waiting for one nobody can type
- `GIT_EDITOR=true`: `rebase --continue` opens an editor for the commit message. `true` exits at once, so Git keeps the message it has. Without it the rebase waits until the 20-second timeout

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
