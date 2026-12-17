# Phase 34b — Release Files

## Status

Completed

## Goals

The package is ready to publish as `devvault` under MIT: its page on npm explains how to install and use it, and it holds nothing from the computer that built it.

- **`package.json`:**
  - `name: "devvault"`, `private` removed, `version: "0.1.0"`
  - `description`, `keywords`, `license: "MIT"`, `repository`, `homepage` and `bugs` pointing at the GitHub repository, `author`
  - `engines` and `files` stay as 33a set them; `scripts/test-package.ts` and its file list follow the new name
- **`LICENSE`:** the MIT text, with the year and the holder from the Git author of this repository
- **`CHANGELOG.md`:** Keep a Changelog form, one `0.1.0` entry listing what the first release does, in a user's words
- **`README.md`, rewritten for someone who installs from npm:**
  - What DevVault is, in a few lines, and one screenshot
  - Needs: Node 22.12 or newer and Git with a name and email
  - Install: `npm install -g devvault`, then `devvault init`, `devvault start`, `devvault sync`, each with its options
  - The vault: where it lives, its layout, an item's frontmatter, collections
  - Settings: `~/.devvault/settings.json`, `~/.devvault/.env`, `DEVVAULT_PATH`, and which wins
  - AI: optional, own key, what is sent and when
  - Local only: the app answers only on `127.0.0.1`; no accounts, no hosted version
  - Troubleshooting: the CLI's common errors and what to do
  - Tested on: the systems 34a's CI runs, and what is known to be unchecked
  - The developer part (source setup, `npm run` scripts, seed, tests) moves to `CONTRIBUTING.md`, linked from the README
- **No build path in the package:**
  - `.next/required-server-files.js` and `.json` hold the absolute project path, user name included. `scripts/build-package.ts` takes it out after the build, once it is known what reads those files and what value keeps `next start` working
  - `scripts/test-package.ts` fails, instead of warning, when a packed file holds the project path or the home folder
  - The installed app still starts, reads a vault and syncs: `test:package` already covers this
- **`npm publish --dry-run`** shows the name, version, file count and size, with no surprises

## Open Questions

Defaults stand unless changed at load:

- First version? Default: `0.1.0`, because it is the first public release and the vault format may still change
- `author` in `package.json`? Default: the name only, no email, because the email would be public on npm

## Out of Scope

- The actual publish and the checks before it: 34c
- A website for the docs: after every phase, not in this release
- CI: 34a

## Notes

- Taken at load: both defaults, as neither was changed
- Depends on: 34a, so the README's "Tested on" is true
- Decisions taken at `/todo spec`: name `devvault`, MIT, published by hand from this Mac
- npm listed `devvault` as unpublished on 2026-08-18, so the name is likely free again. npm confirms only at the first publish. If it refuses, the fallback is `@yunuskrt/devvault`, asked about then. Looked at again on 2026-12-17: still unpublished. Version `1.0.0` was used once, and npm never lets a version be used twice, so `1.0.0` may have to be skipped later
- Constraints:
  - Every command in the README is run once, as written, against a throwaway vault with `DEVVAULT_HOME` in a temp folder and `DEVVAULT_PATH=`
  - The README never shows a real key, path or email
- Verification:
  - `npm run verify` and `npm run test:package` pass; `test:package` fails on a planted path (proved with `npm run break`)
  - `npm publish --dry-run`, never a real publish
  - The README read as Markdown on GitHub after the push, by the user
- **Deviations recorded during implementation:**
  - The build path is replaced with `.`. Nothing in `next start` needs it: the reason is in `context/docs/code-notes.md` § The package
  - A home folder shorter than 8 characters, such as `/root`, is not searched for, as it would match other people's code
  - The search also finds the path with doubled backslashes and with `/`, as a Windows build writes it
  - The changelog says `Unreleased` instead of a date. 34c sets the date on the day of the publish
  - The README's links and its screenshot (`.github/assets/dashboard.png`) are full GitHub addresses, so they work on npm too. The screenshot shows only once it is on `main`
  - `CONTRIBUTING.md` asks for Node 22.13, as ESLint 10 needs it; DevVault itself stays at 22.12
  - The README lists Safari and Firefox as not tested. 34c checks Safari and corrects the list
  - The seed script's message names `CONTRIBUTING.md`, and Part 7's guide has the new package name
  - The README's commands were run from the packed file, as `npm install -g devvault` works only after the publish. 34c installs from npm
  - Added after the review: the README names `autoCommit`, and the `cleanup` skill looks for variables in `CONTRIBUTING.md` too
