---
name: cleanup
description: Clean up project housekeeping tasks (add "run" to execute fixes)
argument-hint: run|check
---

Review the codebase for cleanup tasks:

1. History in @context/current-feature.md runs from oldest to newest, with no line over 75 characters
2. Comments that break the rule in `context/coding-standards.md`: block comments, or longer than one line or 75 characters
3. Unnecessary `console.log` statements in `src/`
4. Unused imports
5. Relative imports that should use `@/`
6. Stale TODO comments
7. Orphaned or unused files
8. Context files that no longer match the project: `context/README.md`, `project-overview.md`, the known gaps in `todo.md`, and spec Status lines
9. Environment variables read in code but missing from `README.md`. Compare names only; never print a value
10. `@ts-ignore` and `@ts-expect-error` comments that may be stale

**Mode: $ARGUMENTS**

If no argument or the argument is "check":

- Only report findings, don't modify anything
- List what would be cleaned up

If the argument is "run" or "fix":

- First, report all findings with numbered items
- Then ask, in English and Turkish: "Which items would you like me to fix? (enter numbers like 1,3,5 or 'all' or 'none')"
- Wait for the answer before making any changes
- Only fix the items named. Delete a file only if it was named
- Report what you changed
