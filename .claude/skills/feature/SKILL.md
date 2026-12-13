---
name: feature
description: Manage the current feature from spec to merge - load, start, test, review, manual-test guide, explain or complete
argument-hint: load <spec>|start|test|review|manual [run]|explain|complete
---

# Feature Workflow

Manages the full lifecycle of a feature or fix from spec to merge.

## Working File

@context/current-feature.md

### File Structure

- `# Current Feature` - H1, with the feature name when active
- `## Status` - Not Started | In Progress | Completed
- `## Goals` - What success looks like
- `## Notes` - Context and constraints from the spec, plus a `Spec:` line with its path
- `## History` - Completed features, one line of at most 75 characters each (append only)

## Task

Execute the requested action: $ARGUMENTS

| Action     | Description                                             |
| ---------- | ------------------------------------------------------- |
| `load`     | Load a feature spec or inline description               |
| `start`    | Create the branch and implement                         |
| `test`     | Verify in the browser, write unit tests, run all checks |
| `review`   | Check goals met, code quality, scope                    |
| `manual`   | Write a manual-testing guide; `manual run` follows it   |
| `explain`  | Document what changed and why                           |
| `complete` | Check, commit, merge, push, reset                       |

See [actions/](actions/) for detailed instructions.

If no action is provided, explain the available options.
