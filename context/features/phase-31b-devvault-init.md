# Phase 31b — `devvault init`

## Status

Completed

## Goals

One command sets up a computer: a new vault, a folder that is already there, or a vault from a Git address. It only asks and prints; the work is done by 31a.

- **`commander`** (a dependency) and the CLI in `src/cli/`:
  - `index.ts`: the program, with `--help` and `--version`. `start` and `sync` come in phase 32
  - `init.ts`: the command. It gets its questions and its output passed in, so a test can answer and read
  - `output.ts`: success, warning and error lines in one style, for phase 32 too. Errors go to stderr. Colors only in a terminal, and never with `NO_COLOR`
- **`npm run devvault -- init`** runs it from the source, as `npm run seed` does. It loads `.env.local`, so it knows when `DEVVAULT_PATH` is set there. The real `devvault` command comes with the package (phase 33)
- **With questions,** when it runs in a terminal without arguments (§ Layout)
- **With arguments,** it asks nothing:

  | Command | What it does |
  | --- | --- |
  | `devvault init <folder>` | Creates a vault there, or connects the one that is there |
  | `devvault init <folder> --remote <address>` | The same, and adds the remote |
  | `devvault init <folder> --clone <address>` | Clones into the folder |

- **What it checks and says:**
  - No Git, or no name and email in Git: the command that fixes it, before anything is written
  - A vault is already remembered: it names it. With questions it asks before it changes to the new one; with arguments it changes and says so. The old vault isn't touched
  - `DEVVAULT_PATH` is set: a warning that it wins over what was just saved
  - A vault without Git: with questions it asks whether to start it; with arguments it only says how
  - A login that fails: how to check it, with the same address in plain `git`. No login or token is ever printed
  - At the end: where the vault is, and what to do next
- **It ends cleanly:** exit code 0 or 1. Ctrl+C stops without a stack trace. Without a terminal and without a folder it fails with the right usage, and never waits for an answer
- **Docs:** `README.md` § Getting started begins with the command, and `CLAUDE.md` § Commands names it. The setup screen (`VaultSetup.tsx`) shows it
- **Tests:**
  - Unit tests in `src/cli/` for each command, each question path and each message
  - One end-to-end test: the real command sets up a vault in a temp folder, and the app, started without `DEVVAULT_PATH`, opens it

## Layout

```text
$ devvault init

Where is your vault?
  1  Create a new one
  2  Use a folder on this computer
  3  Clone it from a Git address
Choose 1, 2 or 3 [1]: 1

Folder [~/devvault]:
Git address of an empty repository, to sync with (Enter to skip):

✓ Created a vault in /Users/you/devvault
✓ DevVault will use it from now on

Next: start DevVault, and click Sync to push the vault.
```

A wrong answer gives its reason and the same question again. The last line fits the case: without a remote it says how to add one.

## Open Questions

Loaded on 2026-12-16. All defaults stand:

- Where does the CLI live, and how does it share code? Default: `src/cli/`, importing `@/lib/…` like the app. The lint rules, the alias and the tests already cover `src/`. Nothing is copied: the files with `import 'server-only'` run outside Next.js with Node's `react-server` condition, as the seed script does today (§ Notes)
- A library for the questions? Default: no, Node's own `readline`. Three short questions don't need one, and the newest `@inquirer/prompts` refuses Node versions before 22.22
- Does init open the app at the end? Default: no. `devvault start` comes in phase 32 and can be offered then

## Out of Scope

- `devvault start` and `devvault sync`: phase 32
- The npm package and its `bin` entry: phase 33
- Example items in a new vault: it starts empty, chosen by the user on 2026-12-16. `npm run seed` stays a developer tool
- Choosing the OpenAI key or other settings
- Creating the repository on GitHub: the user makes an empty one first

## Notes

- Depends on: 31a
- Answered by the user on 2026-12-16, at `/todo spec`: questions in a terminal, and arguments for scripts
- **Tried on 2026-12-16:** `esbuild` can bundle `config.ts` and `lib/git` for plain Node. With `--conditions=react-server` the bundle runs; without it, `server-only` throws. So the default for the CLI folder also works in the package (phase 33)
- **Known from 31a:**
  - A folder whose first commit failed counts as `new`, so `createVault` finishes it. `init` needs no path of its own for that
  - After a clone, an error already says that the clone is still there, and to use that folder. `init` prints it as it is
- Constraints:
  - `commander` 15 needs Node 22.12 or newer. DevVault needs 22 already; `engines` is set in phase 33
  - Commands stay thin (`coding-standards.md` § CLI): no Git and no file access in `src/cli/`
  - `exitOverride()` and `configureOutput()` keep Commander from ending the test process
  - In the source folder `.env.local` sets `DEVVAULT_PATH`, so the warning shows there on every run. That is right
  - SSH asks about an unknown host or a passphrase straight in the terminal. The limit for a silent clone (31a) must leave time to answer
- **Deviations recorded during implementation:**
  - Two more files in `src/cli/`: `program.ts` holds the Commander program, so a test can run it and `index.ts` only starts it; `questions.ts` asks in the terminal
  - 31a got two functions for this: `checkFolder` gives the reason against a folder right after the answer, and `describeVault` says whether a vault has Git and a remote
  - "Create a new one" in a folder that is a vault already: it offers to use that vault, instead of only refusing
  - After a remote is added there is one more line than in § Layout: "Sync will use that repository"
  - A clone asks for the folder first and the address last. A wrong address or a failed login asks for the address again
  - An empty folder argument, such as an unset variable in a script, is refused. It would have meant the folder the command runs in
  - Commander 15 repeats extra arguments in its error, such as an address with a token after a forgotten `--clone`. Logins are removed from its messages
  - Without Git, the message names a command only for macOS, and the download page for other systems
  - The advice at the end says `devvault init …`, as in § Layout. Until phase 33 that is `npm run devvault -- init …`
  - `DEVVAULT_PATH is not set` is now only for the seed script. The setup screen says that DevVault doesn't know where the vault is, shows the command first, and no longer names `npm run seed`
  - Through `npm run`, Ctrl+C during a clone ends npm itself first, so "Stopped." may not show. Run directly, it shows, with exit code 1
  - Connecting a vault now needs Git with a name and email too. In 31a only creating, cloning and `startGit` did, so without Git the path was saved before the command failed
  - After the review:
    - With `--remote` and a vault that is there, the remote is added before the path is saved. If it fails, the old vault stays in use
    - `addRemote` accepts the address that the vault has already, so the same command can run twice. 31a refused every second `origin`
    - Logins are removed from messages and logs up to the last `@`, as a password can hold one
    - Folders and addresses in a suggested command are quoted for the shell
    - The app's messages about a saved path that is gone name the command, not `settings.json`
- Verification, only in temp folders, with `DEVVAULT_HOME` in one too. **Never run `init` without it on this computer:** it would change which vault the user's app opens
  - In a real terminal: the three paths, a wrong answer, Ctrl+C at a question and during a clone, and output sent to a file
  - Two computers: create a vault with a bare repository as the remote, Sync in the app, then `--clone` it with a second `DEVVAULT_HOME`, and see the item there
  - `npm run test:e2e` and `npm run check` pass, and `~/devvault` is unchanged
  - Not possible here: Windows and Linux (phase 34)
