# Manual Testing — Part 7 CLI & Release (phases 31, 41, 32, 33)

Follow it top to bottom. Each step says what to do and what you should see. If anything differs, stop and report the step number with what you saw.

**What it covers:** the npm package and its Node check (33), `devvault init` (31), `devvault start` and `sync` (32), setup and remotes in the app (41), and `~/.devvault/.env` (33b).

**You need:** this Mac, about 35 minutes. Your dev server on port 3000 can stay on.

**Safe by design:** the test terminal gets its own `HOME` in a temp folder. There, `~/devvault` and `~/.devvault` are throwaway folders, so pressing Enter at any question can't reach your real vault. Every remote is a local folder; nothing goes online.

## Part 0 — Setup

In a terminal, in the project folder:

```bash
export T=$(mktemp -d)
npm pack --pack-destination "$T"
npm install --global --prefix "$T/prefix" "$T"/dev-vault-0.1.0.tgz --no-audit --no-fund
mkdir "$T/home"
git config --file "$T/home/.gitconfig" user.name "$(git config --global user.name)"
git config --file "$T/home/.gitconfig" user.email "$(git config --global user.email)"
git config --file "$T/home/.gitconfig" init.defaultBranch main
cat > "$T/env.sh" <<EOF
export T="$T"
export HOME="$T/home"
export PATH="$T/prefix/bin:\$PATH"
unset DEVVAULT_HOME DEVVAULT_PATH OPENAI_API_KEY
cd "\$HOME"
EOF
echo "source $T/env.sh"
source "$T/env.sh"
```

**Expect:**

- `npm pack` builds the CLI and the app (a few minutes), then names `dev-vault-0.1.0.tgz`
- The install ends with `added … packages`
- Copy the `source …/env.sh` line it printed: any extra terminal in this guide runs it first
- `which devvault` prints `<temp>/prefix/bin/devvault`

## Part 1 — The package

**1.1** `devvault --version`, then `devvault`

- `0.1.0`
- A help text that lists `init`, `start` and `sync`

**1.2** With the older Node on this Mac: `/usr/local/bin/node "$(which devvault)" --version`

- `✗ DevVault needs Node.js 22.12 or newer, and this is 20.18.0. Install a newer Node.js, then run this again.`
- `echo $?` prints `1`

**1.3** A copy without its build:

```bash
B="$T/prefix/lib/node_modules/dev-vault/.next/BUILD_ID"
mv "$B" "$B.bak"; devvault start --no-open; mv "$B.bak" "$B"
```

- `✗ This copy of DevVault has no build of the app. Install DevVault again with npm, then run this again.`

## Part 2 — `devvault init`

**2.1** `devvault init`, then press Enter at all three questions

- The questions: `Where is your vault?` with choices 1 to 3, `Choose 1, 2 or 3 [1]:`, `Folder [~/devvault]:`, then `Git address of an empty repository, to sync with (Enter to skip):`
- `✓ Created a vault in …/home/devvault`
- `✓ DevVault will use it from now on`
- `Next: start DevVault. To sync with another computer, make an empty repository on your Git host and run:` and a `devvault init … --remote <address>` line
- `cat ~/.devvault/settings.json` shows that `vaultPath`

**2.2** A folder that holds something else: `mkdir ~/project && touch ~/project/index.ts && devvault init ~/project`

- `` ✗ That folder holds other files, and a vault's `.gitignore` would hide them from Git. Choose an empty folder or a new one. ``

**2.3** `devvault sync`, then `devvault sync -m ""`

- `Vault: ~/devvault`, then `` ✗ This vault has no remote, so nothing was synced. Add one in DevVault under Settings, or with `git remote add origin <address>` in the vault. ``
- `✗ The commit message is empty. Leave out -m for the usual one.`

**2.4** Add a remote: `git init --bare ~/remote.git && devvault init ~/devvault --remote ~/remote.git`

- `✓ Connected the vault in …/home/devvault`
- `✓ DevVault will use it from now on`
- `✓ Sync will use that repository`
- `Next: start DevVault, and click Sync to push the vault.`

## Part 3 — `devvault start`

**3.1** `devvault start` (with your dev server on 3000)

- `✗ Port 3000 is in use, maybe by DevVault itself. Use --port to choose another.`

**3.2** `devvault start --port 3100`

- `Vault: ~/devvault`, then `✓ DevVault is running at http://127.0.0.1:3100. Press Ctrl+C to stop.`
- Your browser opens on the dashboard, with no items
- Click **New Item**, choose **Note**, title `Hello`, content `First line.`, then create it. Don't click Commit

**3.3** With the tab still open, press Ctrl+C once in the terminal

- Within 5 seconds: `DevVault stopped.`

## Part 4 — `devvault sync` with a second computer

The "laptop" is a second folder on this Mac, `~/laptop`, cloned from `~/remote.git`, which stands in for GitHub. A command that starts with `DEVVAULT_HOME=$HOME/laptop-home` runs as the laptop; one without it runs as this computer. Use the same terminal throughout.

**4.1** `devvault sync`

- `Vault: ~/devvault`
- `✓ Committed 1 file.`
- `✓ Pushed 2 commits.`

**4.2** The second computer, with its own settings: `DEVVAULT_HOME=$HOME/laptop-home devvault init ~/laptop --clone ~/remote.git`

- `Cloning…`, `✓ Cloned the vault into …/home/laptop`, `✓ DevVault will use it from now on`, `Next: start DevVault.`
- `cat ~/.devvault/settings.json` still names `…/home/devvault`

**4.3** A change on the laptop, then here:

```bash
echo "From the laptop." >> ~/laptop/notes/hello.md
DEVVAULT_HOME=$HOME/laptop-home devvault sync
devvault sync
```

- Laptop: `Vault: ~/laptop`, `✓ Committed 1 file.`, `✓ Pushed 1 commit.`
- Here: `Vault: ~/devvault`, `✓ Pulled 1 commit.`

**4.4** A conflict:

```bash
echo "Laptop again." >> ~/laptop/notes/hello.md
DEVVAULT_HOME=$HOME/laptop-home devvault sync
echo "This computer." >> ~/devvault/notes/hello.md
devvault sync; echo "exit $?"
```

- Here: `✓ Committed 1 file.`, `✗ Sync stopped: 1 file changed on both sides.`, `  notes/hello.md`, `` Resolve them in DevVault or with Git, then run `devvault sync` again. ``, `exit 1`

**4.5** `devvault sync` again, then `git -C ~/devvault rebase --abort`

- `` ✗ Your vault is in the middle of a rebase. Resolve it in DevVault, or run `git rebase --abort` in the vault, then run `devvault sync` again. ``
- After the abort, `git -C ~/devvault status --short` prints nothing

## Part 5 — Setup in the app

Open a **second terminal** and run the `source …/env.sh` line in it. Then, in the first terminal:

```bash
git init --bare ~/ui-remote.git
DEVVAULT_HOME=$HOME/ui-home devvault start --port 3100
```

**5.1** The setup screen

- The terminal: `No vault is set up yet. DevVault will ask for one.`, then the running line. No `VaultError` lines, also after the page loads
- The browser: **No vault configured**, `DevVault doesn't know where your vault is yet.`, the tabs **Create**, **Use a folder** and **Clone**, and `Or in a terminal: devvault init`

**5.2** Create: Folder `~/ui-vault`, leave the Git address empty, click **Create the vault**

- The dashboard opens, with no items
- Second terminal: `cat ~/ui-home/settings.json` names `…/home/ui-vault`

**5.3** Open **Settings** (bottom of the sidebar)

- Vault, Folder: `~/ui-vault`, `Chosen when DevVault was set up.`
- Remote: `Commits stay on this computer. Add an empty repository on your Git host to sync your vault.` and **Add a remote**
- AI, OpenAI key: **Not set**, `AI isn't set up. Add OPENAI_API_KEY to ~/.devvault/.env and restart DevVault.`

**5.4** Click **Add a remote**, enter `~/ui-remote.git`, click **Add the remote**

- Toast: `Remote added. Sync to push your vault to it.`
- The Remote row shows the address and `Sync pushes your commits to it and pulls from it.`

**5.5** Click **Sync** in the sidebar

- Second terminal: `git --git-dir ~/ui-remote.git log --oneline` shows `Set up the vault`

**5.6** Second terminal: `rm ~/ui-home/settings.json`. Reload the page, choose **Use a folder**, Folder `~/ui-vault`, click **Use this vault**

- The setup screen came back after the reload; now the dashboard opens

**5.7** Again `rm ~/ui-home/settings.json` and reload. Choose **Clone**, Git address `~/remote.git`, Folder `~/ui-clone`, click **Clone the vault**

- The dashboard opens with one note, **Hello**

**5.8** Ctrl+C in the first terminal, the tab still open

- Within 5 seconds: `DevVault stopped.`

## Part 6 — The settings file `~/.devvault/.env`

**6.1**

```bash
echo "DEVVAULT_PATH=$HOME/laptop" > ~/.devvault/.env
echo "OPENAI_API_KEY=sk-fake-for-tests" >> ~/.devvault/.env
devvault sync
```

- `Vault: ~/laptop, from DEVVAULT_PATH`, then `✓ Already up to date.`

**6.2** The terminal wins over the file: `DEVVAULT_PATH=$HOME/ui-clone devvault sync`

- `Vault: ~/ui-clone, from DEVVAULT_PATH`, then `✓ Already up to date.`

**6.3** `devvault start --port 3100 --no-open`, then open http://127.0.0.1:3100/settings yourself. **Don't click Test connection**: it would send the fake key to OpenAI

- The terminal: `Vault: ~/laptop, from DEVVAULT_PATH`
- Folder: `~/laptop`, `From DEVVAULT_PATH, which wins over the vault set up here. Without it, DevVault would open ~/devvault.`
- OpenAI key: **Key set**, `Read from OPENAI_API_KEY. A key set in the terminal wins over ~/.devvault/.env.`
- Close the tab, then Ctrl+C: `DevVault stopped.` at once

**6.4** `devvault init ~/devvault`

- `✓ Connected the vault in …/home/devvault`, `✓ DevVault will use it from now on`
- `` ! `DEVVAULT_PATH` is set, and it wins over the vault that was just saved. Remove it from `~/.devvault/.env` or your shell to use this one. ``

**6.5** A file that can't be read: `rm ~/.devvault/.env && mkdir ~/.devvault/.env && devvault --version`

- `` ! `~/.devvault/.env` can't be read, so DevVault goes on without it. ``, then `0.1.0`

## Part 7 — The automatic package check (optional)

In a **new, normal terminal** (without `env.sh`), in the project folder: `npm run test:package`. About 5 minutes.

- It checks the file list and that no `.env` value is packed, then installs and runs `init`, `start`, `sync` and the settings file
- It ends with `✓ The package installs and runs.`

## Clean-up

1. Stop any `devvault start` with Ctrl+C, and close the terminals that ran `env.sh`
2. In a normal terminal: `rm -rf <the temp folder>`, the path in the `source …/env.sh` line without `/env.sh`
3. `ls ~/.devvault` prints `No such file or directory`: your real home was never used

## Troubleshooting

| You see | Likely cause |
| --- | --- |
| `devvault: command not found`, or paths in your real home | `env.sh` wasn't sourced in this terminal |
| `Git needs your name and email` | Your global Git has no name or email; set them in `<temp>/home/.gitconfig` |
| `Port 3100 is in use` | A `devvault start` is still running in another terminal |
| The browser doesn't open in 3.2 or 5.1 | Open the address the terminal printed |
| Another number of commits in 4.1 | Report it: the count is the guide's expectation, not yet seen in a run |
