---
name: todo
description: Manage the DevVault build phases in context/todo.md - current, spec, remaining, done or list
argument-hint: current|spec [phase-number]|remaining|done|list <phase-number>
---

# Todo Phase Workflow

Tracks progress through the build phases.

## Working Files

- @context/todo.md - the ordered phase checklist, the source of truth for progress
- `context/features/` - the spec files written for each phase

### File Structure

Each phase is one line:

```text
- [ ] **Phase NN — Title**: short description.
- [ ] 🟡 **Phase NN — Title**: short description. — partially done: <what's left>
```

- `- [ ]` = not started, `- [ ] 🟡` = partly done, `- [x]` = complete
- **Only a space or `x` goes inside the brackets.** Anything else stops the line rendering as a checkbox. Partial state is the 🟡 after the box.
- **Line order is build order.** `## Part` headings only group the lines; they don't change the order.
- **Current phase** = the first `- [ ]` line in the file, 🟡 or not.
- Phase numbers are fixed names. Reordering never renumbers.
- **Known gaps and decisions** is a table keyed by phase number. Only `spec` and `remaining` read it, and only `done` removes rows.

## Task

Execute the requested action: $ARGUMENTS

| Action      | Description                                                             |
| ----------- | ----------------------------------------------------------------------- |
| `current`   | Report the current phase                                                |
| `spec [N]`  | Write phase N (default: current) as one or more specs                   |
| `remaining` | Check what is still missing in the current phase, refresh its 🟡 marker |
| `done`      | Mark the current phase complete                                         |
| `list <N>`  | Make phase N the next phase                                             |

See [actions/](actions/) for detailed instructions.

If no action is provided, explain the available options.
