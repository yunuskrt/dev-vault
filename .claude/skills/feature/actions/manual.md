# Manual Action

Writes a step-by-step manual-testing guide for a feature, or runs one and reports the results. Optional: use it for features with many states or with Git behaviour worth checking by hand.

| Usage | Does |
| --- | --- |
| `/feature manual` | Writes the guide for the feature in current-feature.md |
| `/feature manual <spec> [<spec>…]` | Writes one guide for the named specs |
| `/feature manual run [<file>]` | Follows a guide and reports. Default: the current feature's guide |

## File name

`context/docs/<id>-manual-testing.md`, where `<id>` is:

- the phase id from the spec's H1: `phase-18a`
- for a fix: `fix-<kebab-name>`
- for several specs: their ids joined in build order: `phase-18a-18b`

If the file exists, show what would change and ask before overwriting.

## Writing a guide

1. **Find the scope.** Read current-feature.md or the named specs: Goals, Notes, deviations and Out of Scope. With neither, error: "Load a feature or name a spec: /feature manual <spec>"
2. **Verify before you write.** Every expected result comes from the code or a live run, never from memory: the diff, the components and their exact copy, the action's error messages, and the vault's actual items
3. **Choose the cheapest method** that proves each goal end to end: browser clicks, reading the file on disk, `git status` and `git log`, or a hand edit in the vault
4. **Ask before writing** when a goal has no clean manual path, or a step would restart or reconfigure the developer's server. Recommend an option, in English and Turkish
5. **Never ask the developer to edit code.** Environment values may change if the clean-up part restores them
6. **Write it for the developer,** short and concrete:
   - **Header:** `# Manual Testing — <ID> <Title>`, then "Follow it top to bottom. Each step says what to do and what you should see. If anything differs, stop and report the step number with what you saw." Then what you need and a time estimate
   - **Part 0 — Setup:** the throwaway vault and its server (`context/ai-interaction.md`)
   - **Parts** ordered so each builds the state the next needs. Number steps `N.M`. Each gives the action, then **Expect:** bullets with exact copy, files and numbers
   - **Clean-up:** delete the throwaway vault and restore anything changed
   - **Troubleshooting:** what you see → likely cause
7. **Build in the known traps:**
   - `.env.local` points at the real vault. `DEVVAULT_PATH` set on the command line wins over it
   - `next start` serves the last build, so a code change needs a new `npm run build`
   - A second `next dev` in this folder is refused while one is running; use `next start -p 3100`
   - Git status refreshes on navigation, not while a page sits idle
   - Sync needs a remote. Use a local bare repository, and a second clone as the other computer
8. **Report** the file path, a table of its parts, and any setting change or restart it asks for. Don't commit; `/feature complete` includes it

## Running a guide (`run`)

1. Read the whole guide. Don't edit it during the run; a wrong step is a finding
2. List the steps you can't follow as written and ask once, in English and Turkish, before starting, with an alternative or a skip for each
3. Run it in order with Playwright and Bash. Record the actual text, files and Git output for each step
4. Clean up: delete only what the run created, stop only the servers you started, close the browser
5. Report:
   - a table: Step, Result (✅ pass, ❌ fail, ⏭ skipped), What I saw
   - then the findings: bugs, wrong or unclear steps, each with a suggested fix
   - Fix nothing without being asked
