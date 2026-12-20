# Work on DevVault

How to run DevVault from its source, and how to test a change. To only use it, see the [README](README.md).

## Set up

You need Node.js 22.13 or newer, one more than DevVault itself, because of ESLint. You also need Git, with your name and email set.

```bash
git clone https://github.com/yunuskrt/dev-vault.git
cd dev-vault
npm install
npm run dev     # http://localhost:3000
```

`npm run devvault -- <command>` runs a command of the CLI from the source, such as `npm run devvault -- init`.

## Use a vault of its own

Never try a change on the vault that you use. A sample one has 12 items and 6 collections:

```bash
mkdir -p ~/devvault-sample
DEVVAULT_PATH=~/devvault-sample npm run seed              # refuses if it has content
DEVVAULT_PATH=~/devvault-sample npm run seed -- --force   # overwrites it
```

It is not a Git repository yet: run `git init` in it to try Commit and Sync.

| Variable | What it does |
| --- | --- |
| `DEVVAULT_PATH` | The vault to open. It wins over the saved one |
| `DEVVAULT_HOME` | The folder to use instead of `~/.devvault`. Set it to a temp folder before you try `devvault init`, or it changes the vault that your own DevVault opens |
| `OPENAI_API_KEY` | Your key, for the AI features |

Set them in the terminal, or in `.env.local` in the project folder, which Git ignores. The terminal wins over `.env.local`, and `.env.local` wins over `~/.devvault/.env`.

## Scripts

```bash
npm run dev                 # the development server
npm run build               # the production build
npm run start               # the built app, on port 3000
npm run devvault -- start   # the built app, as the installed command runs it
npm run check               # typecheck, lint, format check, unit tests and build
npm run verify              # check, then the end-to-end tests
npm test                    # unit tests
npm run lint:fix            # fixes what ESLint can
npm run format              # formats the code
npm run test:package        # packs DevVault, installs it in a temp folder, runs it
```

Run `npm run verify` before a pull request. It checks the app, then the [website](#website), and skips either one when it hasn't changed since it passed.

## End-to-end tests

They use the built app in a real browser. Each test has a vault of its own in the temp folder:

```bash
npx playwright install chromium   # once
npm run test:e2e                  # builds the app, then runs the tests
npm run test:e2e:slow             # the AI timeout, about two minutes
npx playwright show-report        # after a failure
```

No test needs an OpenAI key: a server on your computer answers in place of OpenAI.

GitHub runs all of this except the slow test for every pull request, on Ubuntu, Windows and macOS.

## Website

The website is in `site/`, with packages of its own. It builds to static pages and has no app feature:

```bash
cd site
npm ci                # once, and npm run verify needs it too
npm run dev           # http://127.0.0.1:3200/dev-vault/
npm run build         # the static pages, in site/out
npm run preview       # that build, at http://127.0.0.1:3201/dev-vault/
npm run check         # typecheck, lint, format check and build
```

GitHub checks it for each pull request that changes it. It is deployed to GitHub Pages only by hand, from the Website workflow.

Its screenshots are of the real app. To take them again, from the project folder:

```bash
npm run site:screenshots                            # builds the app, then five screenshots
OPENAI_API_KEY=<your key> npm run site:screenshots  # all eight, with the AI ones
```

Each screenshot has a throwaway vault of its own, and an old image is replaced only when its new one succeeds. The AI screenshots send four small requests to OpenAI, billed to your key. Without a key, they are skipped and their images stay.

## Where things are

| Folder | What it holds |
| --- | --- |
| `src/app/`, `src/components/` | The pages and their parts |
| `src/actions/` | What the pages may change |
| `src/cli/` | The commands |
| `src/lib/` | The vault, Git, search and AI, shared by the app and the CLI |
| `e2e/` | The end-to-end tests |
| `site/` | The website |
| `context/` | Standards, design notes and specs |

Read [`context/coding-standards.md`](context/coding-standards.md) before you write code. The design of the vault is in [`context/docs/git-vault-architecture.md`](context/docs/git-vault-architecture.md).
