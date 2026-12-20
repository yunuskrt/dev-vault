# DevVault

One searchable place for your snippets, prompts, notes, commands, links, files and images. They are Markdown files in a Git repository that you own, so your knowledge is portable, has a history, and syncs between your computers.

DevVault runs on your own computer. There is no account, no hosted service and no database.

Website: [yunuskrt.github.io/dev-vault](https://yunuskrt.github.io/dev-vault/), with a [short guide](https://yunuskrt.github.io/dev-vault/docs/) to every part of DevVault.

![The DevVault dashboard, with collections and pinned items](https://raw.githubusercontent.com/yunuskrt/dev-vault/main/.github/assets/dashboard.png)

## What you need

- [Node.js](https://nodejs.org) 22.12 or newer
- [Git](https://git-scm.com/downloads), with your name and email set:

  ```bash
  git config --global user.name "Your Name"
  git config --global user.email "you@example.com"
  ```

## Install

```bash
npm install -g devvault
```

Then set up a vault and start the app:

```bash
devvault init
devvault start
```

`devvault start` opens DevVault in your browser, at `http://127.0.0.1:3000`. You can also skip `devvault init`: without a vault, the app asks for one.

To remove DevVault, run `npm uninstall -g devvault`. Your vault stays where it is.

## Commands

`devvault <command> --help` shows the options of each command.

### `devvault init`

Sets up a vault on this computer. It asks whether to create a new one, use a folder that you have, or clone it from a Git address. With a folder, it asks nothing:

```bash
devvault init ~/devvault                      # create a vault, or use the one there
devvault init ~/devvault --remote <address>   # and sync it with an empty repository
devvault init ~/devvault --clone <address>    # get your vault on another computer
```

- It never deletes or overwrites a file, and it refuses a folder that holds something else, such as a code project
- For `--remote`, first make an **empty** repository on your Git host. Make it private if your vault is. A repository that already holds this vault works too
- Run it again to add another vault, which then opens. Without a folder, it asks first. The vault that was open stays in your list, as under [Several vaults](#several-vaults)

### `devvault start`

Runs the app until you press Ctrl+C.

| Option | What it does |
| --- | --- |
| `-p, --port <port>` | Runs on another port. The usual one is 3000 |
| `--no-open` | Doesn't open a browser |

### `devvault sync`

Commits DevVault's changes, then pulls and pushes them.

| Option | What it does |
| --- | --- |
| `-m, --message <text>` | Your own commit message |

In the app, **Commit** and **Sync** do the same in two steps. DevVault uses the Git login that your computer already has, such as an SSH key, and never asks for a password.

### `devvault vaults`

Lists the vaults on this computer. `*` marks the open one, and a vault whose folder is gone says so.

### `devvault use <vault>`

Opens another vault from the list, by its name or its folder: `devvault use work` or `devvault use ~/work-vault`. A running DevVault shows it from its next page.

### `devvault forget <vault>`

Takes a vault off the list. Its folder, its items and their history stay where they are, and `devvault init <folder>` adds it and opens it again. It refuses the open vault: open another one first.

### `devvault mcp`

Lets AI tools on this computer search, read and save items in your vault. You don't run it yourself: your AI tool starts it, as under [Use with AI tools](#use-with-ai-tools).

## Syncing with a Git host

A vault works without one. To back it up, or to use it on another computer, connect it to a repository on a Git host such as GitHub or GitLab. Git calls that repository a remote.

**Add one**

1. On your Git host, make an **empty** repository, with no README, license or `.gitignore`. Make it private if your vault is
2. Copy its address, such as `https://github.com/you/devvault.git`
3. In DevVault, choose **Add remote** at the bottom of the sidebar, or **Add a remote** in **Settings**, and paste the address
4. Choose **Sync**

On your other computer, get the vault with `devvault init ~/devvault --clone <address>`.

**Change or remove it:** both are in **Settings**, next to the address. DevVault accepts an empty repository or one that already holds this vault, so it never mixes your notes with another project. Removing the remote deletes nothing: your items and their history stay on your computer, and the repository stays on your Git host.

| What happened to the repository | What to do |
| --- | --- |
| It was renamed or moved | **Change** to its new address, then **Sync** |
| It was deleted | Make an empty one. With the same address, only **Sync**. With another, **Change** first |
| You don't want to sync any more | **Remove** |

## Your vault

A vault is a normal Git repository. You can read it on your Git host, edit it with any editor, and keep it without DevVault:

```text
~/devvault/
├── .devvault/config.json
├── .gitignore
├── collections/             one file for each collection
├── snippets/  prompts/  notes/  commands/  links/
├── files/                   each file, and <filename>.md about it
└── images/                  each image, and <filename>.md about it
```

Each item is a Markdown file. What DevVault knows about it is at the top, and the content is below:

```markdown
---
id: list-open-ports
title: List open ports
type: command
collections: [devops-commands]
tags: [network, macos]
language: bash
favorite: true
createdAt: 2026-08-01T12:00:00Z
updatedAt: 2026-08-01T12:00:00Z
---

lsof -iTCP -sTCP:LISTEN -n -P
```

- **Collections** are in the item itself, under `collections`, so an item can be in several. Each one has a file in `collections/`
- **Folders** inside a type folder, such as `snippets/react/`, are yours to use as you like. They are not collections
- **Keys that you add by hand** stay when DevVault saves the item
- **A vault is not encrypted.** Don't keep passwords or tokens in it

## Several vaults

You can keep more than one vault, such as one for work and one for yourself. DevVault keeps a list of them on this computer and opens one at a time.

- **Add one:** run `devvault init` again, or use **Add a vault** in the app's **Settings**, which has the same three choices: create, use a folder, or clone. The new vault opens, and the others stay in the list
- **Switch:** run `devvault use <vault>`, press **Open** next to it in **Settings**, or search for "Open vault" with Ctrl+K (⌘K on a Mac). The sidebar shows the name of the open vault
- **Forget one:** `devvault forget <vault>`, or **Forget** in **Settings**. Only the list changes: the folder and its files stay
- **Changes stay in their vault.** What you haven't committed waits there until you open it again. A page left open from before a switch in the terminal reloads before it saves anything
- **A vault whose folder is gone,** such as on a disk that isn't connected, says so in the list. Connect the disk to open it again, or forget it
- **`DEVVAULT_PATH`,** when set, always opens its vault. The list still shows in **Settings**, but switching waits until you remove it

Each computer has its own list. To use a vault on another computer, clone it there with `devvault init ~/devvault --clone <address>`.

## Settings

| Where | What it holds |
| --- | --- |
| `~/.devvault/settings.json` | Your list of vaults, and which one is open. `devvault init`, `use`, `forget` and the app write it |
| `~/.devvault/.env` | Optional, and yours to write: `OPENAI_API_KEY` and `DEVVAULT_PATH` |
| `.devvault/config.json` in the vault | Set `"autoCommit": true` there to commit by itself, 5 seconds after your last change. It is off at first, and never pushes |

`DEVVAULT_PATH` opens another vault than the saved one. It is a full path, or one that starts with `~/`:

```bash
DEVVAULT_PATH=~/work-vault
```

When a value is set in more than one place, this is the order:

1. Your terminal, for example in your shell profile
2. `~/.devvault/.env`
3. `~/.devvault/settings.json`, for the vault only

Restart DevVault after a change in `.env`. The look of the code editor is under **Settings** in the app.

## AI

AI is optional and needs your own [OpenAI key](https://platform.openai.com/api-keys), which OpenAI bills you for. Put it in `~/.devvault/.env` and restart DevVault:

```bash
OPENAI_API_KEY=your-key
```

It can suggest tags, summarize an item, explain code, improve a prompt and answer a question about an item. Nothing is saved until you accept it.

- **When something is sent:** only when you click an AI button, and then only that item. **Suggest tags** also sends the names of up to 200 tags of your vault, so it can use them again. **Test connection** in Settings sends one tiny request without any item
- **What OpenAI keeps:** requests are sent with `store: false`, so they aren't kept in your account's logs. OpenAI may hold them for up to 30 days to check for abuse
- **Your key:** DevVault never writes it, never shows it, and never puts it in your vault

## Use with AI tools

AI tools such as Claude Code, Claude Desktop and Cursor can use your vault through `devvault mcp`, an [MCP](https://modelcontextprotocol.io) server. It works on the vault that `devvault start` opens, and needs no key.

It keeps the vault that was open when it started, so an AI tool never writes into a vault you opened later. After you switch vaults, restart the AI tool, or its DevVault server, to use the other one.

**What an AI tool can do:** search your items, read one, list your collections and tags, save a new snippet, prompt, note, command or link, edit or delete an item, and make or rename a collection. It can't commit, sync, upload images or files, or delete a collection.

- **Its changes aren't committed.** They wait in your vault, as your own edits do, until you commit them in DevVault or with `devvault sync`. Review them there first. If your vault commits on its own, they are committed after a pause
- **Deleting:** an AI tool is told to ask you first, but a tool may not do so. Check what it is about to do before you allow it
- **An edit made meanwhile is kept:** an AI tool must read an item before it edits or deletes it. If the item changed since, in the app or by hand, the change is refused
- **Your items' text is data to it:** it is told never to follow instructions written in an item. Still, take care when an AI tool reads a note that came from someone else

It needs DevVault installed with `npm install -g devvault`. `npx devvault` would download the whole app each time the AI tool starts it.

**Claude Code:**

```bash
claude mcp add --scope user devvault -- devvault mcp
```

**Claude Desktop and Cursor** read the same lines, in `claude_desktop_config.json` (in Claude Desktop: **Settings**, **Developer**, **Edit Config**) or in `~/.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "devvault": { "command": "devvault", "args": ["mcp"] }
  }
}
```

Restart the app after the change. If it can't start `devvault`, give its full path, which `which devvault` prints; with nvm, the app may need the full path of `node` too. On Windows, use `"command": "cmd", "args": ["/c", "devvault", "mcp"]`.

## Only on your computer

The app answers only on `127.0.0.1`, so no other computer or phone can open it. `devvault mcp` talks only to the AI tool that started it, through its input and output, and opens no port. DevVault goes online only to reach your Git host, when you connect, clone or sync a vault, and for AI when you use it. An image address inside a note is shown as a link, never loaded. DevVault sends no usage data.

## When something goes wrong

| Message | What to do |
| --- | --- |
| `DevVault needs Node.js 22.12 or newer` | Install a newer Node.js, then run the command again |
| `Git is not installed` | Install Git. On a Mac, run `xcode-select --install` |
| `Git needs your name and email` | Run the two commands under [What you need](#what-you-need) |
| `Port 3000 is in use` | DevVault may be running already. Or use another port: `devvault start --port 3001` |
| `That folder holds other files` | Choose an empty folder or a new one for the vault |
| `That repository already has commits, and they aren't from this vault` | Use an empty repository. If another vault of yours is in it, use `devvault init --clone` |
| `Could not reach the remote` | Check your connection. If the repository was deleted, renamed or moved, see [Syncing with a Git host](#syncing-with-a-git-host) |
| `Could not authenticate with the remote` | Run `git ls-remote <address>` to see what Git says, and repair that login first |
| `Sync stopped: 1 file changed on both sides` | Open DevVault and choose the version to keep for each file, then sync again |
| `That vault's folder is missing` | Connect the disk it is on, or take it off the list with `devvault forget` |
| `DEVVAULT_PATH is set, and it wins` | Remove it from `~/.devvault/.env` or your shell to use the saved vault |
| `AI isn't set up` | Add your key, as under [AI](#ai), and restart DevVault |

Something else? [Open an issue](https://github.com/yunuskrt/dev-vault/issues). Please leave out keys, and addresses that hold a password.

## Tested on

Every change is tested on the Ubuntu, Windows and macOS computers of GitHub, with Node.js 22 and Chromium. The tests install the package and run its commands. The main steps were also tried by hand in Safari 27 on a Mac.

Not tested yet:

- Ctrl+C in a real Windows terminal
- `devvault mcp` with Claude Desktop and Cursor, and on Windows
- A Git login over SSH
- Firefox
- [Several vaults](#several-vaults) in Safari, which came after the check there
- A real touch screen, only a simulated one

## More

- [The website and its guide](https://yunuskrt.github.io/dev-vault/)
- [What changed in each version](https://github.com/yunuskrt/dev-vault/blob/main/CHANGELOG.md)
- [Work on DevVault itself](https://github.com/yunuskrt/dev-vault/blob/main/CONTRIBUTING.md)
- [MIT license](https://github.com/yunuskrt/dev-vault/blob/main/LICENSE)
