# Review Action

1. Read current-feature.md and its spec to understand the goals
2. Read the whole diff: `git diff main`, plus untracked files
3. Check for:
   - ✅ Goals met
   - ❌ Goals missing or incomplete
   - ⚠️ Bugs, security or quality issues, and broken rules from `context/coding-standards.md`
   - 🚫 Scope creep: code beyond the goals
   - 📄 Deviations not yet recorded in the spec
4. For a feature with a lot of new UI, offer a run of the `ui-reviewer` agent
5. Verdict: ready to complete, or needs changes, with each issue as `file:line` and a fix
6. Fix nothing without being asked. After fixes, run `npm run check` again, then `npm run test:e2e`
7. When ready, give the next command: `/todo done` for a phase, `/feature complete` for a fix or a feature outside the phases
