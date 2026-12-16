# Spec Action

Turns a phase into one or more ready-to-build spec files in `context/features/`.
Writes only spec files. Never implements the phase, never edits todo.md.

Usage: `/todo spec` (current phase) or `/todo spec <phase-number>`.

## Selecting the phase

1. If a phase number was given, use that line in todo.md
   - Not found → error and show the valid range
   - Already `- [x]` → say so and ask whether to spec it anyway
2. Without a number, use the current phase. If all are complete, say so and stop
3. If the line carries a 🟡, run the `/todo remaining` inspection first and spec only what is left, naming the finished parts under Notes

## Before writing

1. Read the code the phase touches. Never describe existing code from memory or from an old spec: much of the data layer already exists, so check what can be wired up before planning anything new
2. Read the phase's rows in **Known gaps and decisions**. Gaps become Goals. Decisions become Open Questions with a recommended default
3. If a decision changes the shape of the work, such as a library or the main layout, ask with `AskUserQuestion`, in English and Turkish, before writing. Smaller ones go into the spec with a default
4. Read the note that covers the phase: the table in `context/docs/devstash-plan.md` lists them. Take the behaviour and the warnings, check them against our code, and don't name the source in the spec
5. Look up current docs for any library the phase adds

## Deciding one spec or several

Break the phase into concrete deliverables (lib modules, server actions, routes, components, CLI commands, tests). Split when any of these hold:

- Parts sit in layers that can be built and verified separately, such as a search index and its UI
- A later part only makes sense once an earlier one exists
- There are more than about 8 deliverables, or more than one focused branch
- The parts are proven in different ways: one by `npm test`, another only in the browser

Otherwise keep one spec. Two to four is the normal ceiling; if it looks like more, ask first.

Specs are built in order, and each one ends with `npm run verify` passing and the app usable.

## File naming

- One spec: `context/features/phase-<NN>-<kebab-title>.md`, e.g. `phase-15-lint-and-format.md`
- Split: a letter in build order, e.g. `phase-18a-item-drawer.md`, `phase-18b-drawer-content.md`
- If a target file exists, show what would change and ask before overwriting

## Spec file structure

Shape each spec to what the phase needs. `## Status`, `## Goals` and `## Notes` are required: `/feature` reads and writes them.

Add a section between Goals and Notes when it earns its place: `## States` for a component's states, `## Layout` for a sketch, `## Contract` for a function or action signature, `## Open Questions`, `## Out of Scope`. Leave out any that would be filler.

```markdown
# Phase <NN><letter?> — <Title>

## Status

Not Started

## Goals

- <deliverable, with real file paths, in build order>

## Open Questions

Defaults stand unless changed at load:

- <question> Default: <answer>, because <reason>

## Out of Scope

- <what this is easy to confuse with, and where it lives>

## Notes

- Depends on: <previous spec, or "none">
- Constraints: <only the standards that bite here>
- Verification: <what to open and click, what `npm test` covers, which vault to use>
```

- Goals are deliverables, not narration
- UI goals name the empty, loading and error states, and the mobile layout
- Anything that writes names the throwaway vault in its Verification (`context/ai-interaction.md`)
- Point to a project file only when it settles something or saves repeating it

## Reporting

List the files created with one line of scope each, the build order, the open questions with their defaults, and the next command: `/feature load <first spec>`.
