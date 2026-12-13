# Done Action

Runs after `/feature review` and before `/feature complete`, so the checked box lands in the feature's own commit.

1. Read todo.md and find the current phase. If all are complete, say so and stop
2. Check that the loaded feature belongs to this phase. If `current-feature.md` holds something else (a fix, another phase), say so and ask before going on
3. Run the `/todo remaining` check
   - **Specs of this phase still to build:** don't tick the box. Set the 🟡 marker and note, name the next spec, and stop. This is normal for a split phase
   - **Other gaps:** list them and ask whether to mark it complete anyway. No answer, no tick
4. Change the line's `- [ ]` to `- [x]`, and remove any 🟡 and note. Leave the text and number alone
5. Delete the phase's rows from **Known gaps and decisions**. If a gap was not fixed, move its row to the phase that will fix it and say so. Add any new gap found while building
6. Report the phase completed, the new current phase, `X/Y` progress, and the next command: `/feature complete`
