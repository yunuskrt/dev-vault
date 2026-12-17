# Phase 34c — Publish

## Status

In Progress

## Goals

The checks never done on real devices are done, then `devvault` 0.1.0 is on npm and installs and runs from there.

- **Release guide** `context/docs/release-manual-testing.md`, short, followed by the user from start to end:
  - Safari on the Mac: steps 1.2, 2.1–2.6 and 3.4–3.6 of `context/docs/real-checks-manual-testing.md`, pointed to, not copied
  - A real Android phone: Part 4 of the same guide
  - A real login: `devvault init --clone` of a private repository the user owns, into a throwaway folder with `DEVVAULT_HOME` set to a temp folder, then a change and `devvault sync`
  - Each result goes into the guide's Results table. A failure is fixed, and the step run again, before publishing
- **Release checklist**, in the same guide:
  1. `main` is clean and CI is green on all three systems
  2. `npm run verify` and `npm run test:package` pass on this Mac
  3. `npm publish --dry-run` looks right
  4. The date of `0.1.0` in `CHANGELOG.md`, and "Not tested yet" in the README, are right
  5. The user runs `npm login` and `npm publish` themselves (their account and its two-factor code)
  6. Tag `v0.1.0` and push the tag; a GitHub release with the changelog entry
- **From the registry:** `npm install -g devvault` into a temp prefix, then `devvault --version`, `init`, `start --no-open` and `sync` against a throwaway vault and a local bare remote, as Part 7's guide does with the tarball

## Open Questions

Defaults stand unless changed at load:

- Who runs `npm publish`? Default: the user, because it needs their npm login and two-factor code, and a published version can't be reused
- A GitHub release next to the tag? Default: yes, with the `0.1.0` changelog entry, because people find releases there

## Out of Scope

- A real iPhone: it can't reach an app on `127.0.0.1` of the Mac; stays a known gap in the README
- Ctrl+C in a real Windows terminal: stays a known gap unless the user has a Windows computer
- Publishing from CI: decided against at `/todo spec`

## Notes

- Taken at load: both defaults, as neither was changed
- Depends on: 34b
- Constraints:
  - Nothing is published, tagged or pushed without the user's word; `npm publish` is the user's own step
  - The private repository check never touches `~/devvault` or `~/.devvault`
- Verification:
  - The guide's Results table is filled in
  - `npm view devvault version` shows `0.1.0`
  - The install from the registry runs every command, on a throwaway vault
- After this spec: `/todo done` ticks Phase 34 and deletes its rows in Known gaps
- **Deviations recorded during implementation:**
  - The publish comes after the branch is merged into `main` and CI is green there, so that npm gets the README with the right "Not tested yet", and the tag names the published commit. The spec is completed after the publish, with the last results
  - The device checks run on the packed and installed package, not on a build of the source folder: that is what npm will get
  - They use `http://127.0.0.1:3100`, the address `devvault start` opens. The older guide says `localhost`, which a browser may treat differently, for example for Copy
  - The real login is checked with a new, empty private repository, which the user deletes afterwards. So no real repository gets a test commit, and an empty one is checked too
  - Left out by the user: the steps by finger on the simulated iPhone (3.4–3.6) and the Android phone. Real taps, scrolling and Copy on a touch screen stay unchecked
  - The changelog has the date of 2026-12-17. If the publish is on another day, the date changes first
