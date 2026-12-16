# Complete Action

Running this is the permission to commit, merge and push.

1. Run `npm run verify`. It skips the checks only when this same code has already passed them all. If anything fails, stop and report it. Commit nothing
2. Set Status to "Completed" in the spec file, and confirm its deviations are recorded
3. Reset current-feature.md:
   - H1 back to `# Current Feature`, Status "Not Started"
   - Clear Goals and Notes, keeping the placeholder comments
   - Add one line to the END of History, at most 75 characters: `- 18a Item Drawer: <what it added>.` A fix starts with `Fix`
4. Stage the feature's files and commit with a conventional message (`feat:`, `fix:`, `chore:`). No mention of Claude
   - Look at `git status` first. Leave out anything unrelated and say so
5. Switch to main and merge the branch (no push yet)
6. Delete the local branch
7. Push main to origin once
8. If the branch was pushed earlier, delete it from origin
9. Report the commit, and the next command: `/feature load <next spec>` if the phase has more specs, otherwise `/todo current`
