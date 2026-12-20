# Changelog

What changed in each version of DevVault, for the people who use it.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html). Before 1.0.0, the format of the vault may still change. If it does, it is said here.

## [0.4.0] - 2026-12-21

### Added

- **A website with a short guide** to every part of DevVault, at https://yunuskrt.github.io/dev-vault/
- **Several vaults on one computer,** such as one for work and one for yourself. `devvault vaults` lists them, `devvault use` opens another and `devvault forget` takes one off the list, keeping its files. In the app, **Settings** lists them with **Open**, **Forget** and **Add a vault**, the command palette opens another one, and the sidebar shows which one is open. See "Several vaults" in the README
- **The setup screen offers your other vaults** when the open one's folder is missing, such as on a disk that isn't connected

### Changed

- **`devvault init` keeps the vault that was open in your list** when it opens another one. Without a folder, it asks first
- **`devvault mcp` keeps the vault it started with,** until the AI tool starts it again, so it never writes into a vault you opened later

## [0.3.0] - 2026-12-18

### Added

- **Use your vault from AI tools,** such as Claude Code, Claude Desktop and Cursor, with `devvault mcp`. They can search, read, save, edit and delete items, and make or rename collections. They can't commit or sync, and their changes wait in your vault for you to review and commit. See "Use with AI tools" in the README

## [0.2.0] - 2026-12-17

### Added

- **Change or remove your vault's remote in the app,** in Settings. Use it when your repository was renamed, moved or deleted. Removing it deletes nothing, on your computer or on your Git host
- **Add a repository that already holds this vault,** in the app and with `devvault init --remote`. Before, it had to be empty, so you couldn't add your own again

### Changed

- **Settings shows the remote that Sync uses,** if the vault has more than one

### Fixed

- **Sync no longer says "Already up to date" after a remote was added with Git,** when another computer had pushed to it. It now gets those commits
- **"Could not reach the remote" also shows when the Git host says that the repository isn't there.** With some hosts it was a general Git error

## [0.1.1] - 2026-12-17

Please update from 0.1.0: its Sync could remove notes from your vault.

### Fixed

- **Sync no longer removes notes when the repository was replaced.** This happened when the repository was deleted and made again with a README, or when another computer pushed with force. Notes that were synced before disappeared from the vault, and Sync reported success. To get them back, see below
- **Sync no longer says "Already up to date" when the repository is empty.** If the repository was made again, or its branch was deleted, Sync now pushes your whole vault again
- **Sync uses the remote that your branch follows,** if the vault has more than one
- **Sync says so when your vault is not on a branch,** and what to do. Before, it said "Already up to date" or showed a general error
- **Sync counts only the commits that it pushed.** It could also count commits that the repository already had
- **The sidebar is right after a Sync that failed.** It could still say "Synced"
- **"Could not reach the remote" names another cause:** the repository may have been deleted, renamed or moved

### Getting lost notes back

Git keeps them in the history of the vault on your computer, normally for at least 30 days. Update to 0.1.1 first, then open a terminal in the folder of your vault.

1. Run `git reflog`. Find the line with `pull --rebase --autostash (start)` from the Sync that removed the notes. The line **below** it starts with the ID you need, such as `d4d10e0`
2. List the files that were there before that Sync and are missing now:

   ```bash
   git diff --name-only --diff-filter=D d4d10e0 HEAD
   ```

   The list can also hold notes that you deleted yourself
3. Bring back each file that you want:

   ```bash
   git checkout d4d10e0 -- "notes/docker-networking.md"
   ```

4. Run `devvault sync`, or commit and sync in the app

## [0.1.0] - 2026-12-17

The first release.

### Added

- **Your knowledge in one place:** snippets, prompts, notes, commands, links, files and images, as Markdown files in a Git repository that you own
- **A local app:** create, edit, copy, favorite and pin items, with a code editor, a Markdown preview, an image gallery and downloads
- **Collections:** group items of any type. An item can be in several, or in none
- **Import:** add many files at once, checked in a list before they are saved
- **Search:** titles, content, tags and types, and a command palette with `Cmd+K` or `Ctrl+K`
- **Git without the terminal:** commit, pull and push from the app. When a file changed on two computers, choose which version to keep
- **Setup:** create a vault, use one that you have, or clone it, in the app or with `devvault init`
- **The command line:** `devvault init`, `devvault start` and `devvault sync`
- **AI, if you want it:** with your own OpenAI key, suggest tags, summarize, explain code, improve a prompt, or ask about an item. Everything else works without a key
- **Editor settings:** font size, tab size, line wrapping and six themes

[0.4.0]: https://github.com/yunuskrt/dev-vault/releases/tag/v0.4.0
[0.3.0]: https://github.com/yunuskrt/dev-vault/releases/tag/v0.3.0
[0.2.0]: https://github.com/yunuskrt/dev-vault/releases/tag/v0.2.0
[0.1.1]: https://github.com/yunuskrt/dev-vault/releases/tag/v0.1.1
[0.1.0]: https://github.com/yunuskrt/dev-vault/releases/tag/v0.1.0
