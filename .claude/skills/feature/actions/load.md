# Load Action

1. If `current-feature.md` already holds an unfinished feature, say which and ask before replacing it

2. Check $ARGUMENTS (after "load"):
   - A filename (one word, with or without `.md`): look for `context/features/{name}.md`, then `context/fixes/{name}.md`
   - Several words: use as an inline description and generate goals
   - Empty: error, "load needs a spec filename or a feature description"
   - Not found: list the close matches and stop

3. If the spec has `## Open Questions`, show each with its default, in English and Turkish. Ask with `AskUserQuestion` only about those that change what gets built; the other defaults stand

4. Update current-feature.md:
   - H1 with the feature name, e.g. `# Current Feature: 18a Item Drawer`
   - Goals as bullets under `## Goals`
   - Constraints, answers and verification under `## Notes`, starting with `- Spec: <path>`
   - Status "Not Started"

5. Record changed answers in the spec file too, then show the feature summary and the next command: `/feature start`
