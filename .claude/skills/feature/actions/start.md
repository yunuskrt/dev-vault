# Start Action

1. Read current-feature.md and verify Goals are populated. If empty, error: "Run /feature load first"
2. Check `git status`. If there are unrelated uncommitted changes, stop and ask
3. Create and check out the branch from main, named from the H1:
   - `fix/<name>` when the spec is in `context/fixes/`
   - otherwise `feature/<name>`
4. Set Status to "In Progress" in current-feature.md and in the spec file
5. List the goals, then implement them one by one
6. When the work departs from the spec, record the deviation in the same turn (`context/ai-interaction.md` § Specs Track Reality)
7. Run `npm run typecheck`, `npm run lint` and `npx vitest run --changed main`, which runs only the tests that the change can reach. Every check, and breaking the code, wait for `/feature test`
8. Finish with what was built, any deviations, and the next command: `/feature test`. Do not commit
