# List Action

Makes a phase the next one to build, e.g. `/todo list 23`.

1. If no phase number was given, error: "Usage: /todo list <phase-number>"
2. Find the line in todo.md
   - Not found → error and show the valid range
   - Already `- [x]` → say it is complete and change nothing
3. Warn and ask before continuing if:
   - the current phase is marked 🟡, as this parks work in progress
   - the phase clearly needs an earlier unfinished one, such as Item Actions before the Item Drawer. Name it
4. Move the line to directly after the last `- [x]` line, so it becomes the current phase, even if that puts it under another part heading
5. Keep every other line in its order, and keep phase numbers, 🟡 markers and notes unchanged
6. Report the new order of incomplete phases and which is now current
