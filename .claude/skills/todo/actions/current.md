# Current Action

1. Read todo.md and find the first `- [ ]` line: that is the current phase
2. If every line is `- [x]`, report "All phases complete" and stop
3. Report:
   - Phase number and title, and its one-line description
   - Not started or 🟡 partly done. If partly done, quote its note and point at `/todo remaining`
   - Its spec files in `context/features/`, if any, each with its Status
   - Its rows in **Known gaps and decisions**, if any
   - Progress: `X/Y phases complete`
   - The next command to run: `/todo spec` with no spec yet, otherwise `/feature load <first spec not Completed>`
4. Do not modify any file
