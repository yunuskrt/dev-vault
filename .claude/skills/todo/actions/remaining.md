# Remaining Action

1. Read todo.md and find the current phase
2. List its deliverables: from its spec files in `context/features/` if they exist, otherwise from the phase line and its **Known gaps** rows
3. Inspect the code to see which exist and work. Trust the code, not the spec's Status
4. Report each deliverable as:
   - ✅ Done
   - 🟡 Partial: say what's missing
   - ❌ Not started
5. Update that line's marker. This is the only write this action makes:
   - Some done, some not → `- [ ] 🟡 **Phase NN — ...` with the note ` — partially done: <one line on what's left>`
   - Nothing started → a plain `- [ ]` line with no 🟡 and no note
   - Everything done → leave the line as it is and say it is ready for `/todo done`
6. Finish with the shortest path to close the phase, as ordered steps
7. Implement nothing
