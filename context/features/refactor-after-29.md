# Refactor After Phase 29

## Status

Completed

## Goals

A short pass over the code that phases 25–29 added, before phase 30. The app behaves exactly the same afterwards: no message, focus target, request or rendered markup changes.

1. **Name the answer length** shared by Explain and Ask: `maxOutputTokens: 2_000` is written twice (`src/lib/ai/ask.ts:41`, `src/lib/ai/explain.ts:41`). One named constant, used by both
2. **`openInEditor` reads, so it doesn't refresh the page.** It goes through `action` (`src/actions/vault.ts:323`), which revalidates the whole layout on success and so reads the vault again for nothing. It uses `readAction`, as `checkItemGitState` does
3. **`AiRequestStatus` takes the suggestion.** Seven places pass the same three props from one suggestion: `state`, `cancelId` and `onCancel`. An optional `suggestion` prop gives all three; each place keeps its own `message`, `isMessageHidden` and `onRetry`. The places:
   - `src/components/dashboard/item-drawer/AiSuggestions.tsx` (tags and summary)
   - `src/components/dashboard/item-drawer/ai-suggestions/`: `Explanation.tsx`, `PromptOptimization.tsx`, `AskQuestion.tsx`
   - `src/components/dashboard/item-form/`: `FormSummarySuggestion.tsx`, `FormTagSuggestions.tsx`
4. **The drawer's tag and summary suggestions get parts of their own** in `item-drawer/ai-suggestions/`, as Explain and Optimize have. Today they are inline in `AiSuggestions.tsx` (158 lines). The drawer and form versions stay apart: they save differently, on purpose
5. No new unit tests: the changes keep behaviour, and the existing tests must pass **unchanged**. A goal that needs a test changed for more than an import path is not a refactor and comes out

## Out of Scope

- Item 1 of the scan, `context/README.md` missing `docs/restructure-guide.md`: left out by the user
- The 12 oldest specs without a `## Status` section: they predate it
- A shared `callAction` toast helper, a factory for the AI routes and an `AiButton` wrapper: each saves about a line, and the scan advised against them
- Reading the whole vault on each write, and the type casts the scan listed: not worth it today
- The security findings: `context/fixes/local-only-hardening.md`, after this

## Notes

- From the scan after phase 29, on 2026-12-16: `code-scanner` on the server files changed since the restructure before phase 25 (`959aa6d`), `refactor-scanner` on the client files, and `/cleanup check` on the repo. The user chose the items on the same day
- The refactor scan read about 15 of its 84 files in full, so it may have missed duplication in the sidebar, the shell, most hooks, settings and the vault dialogs. This pass doesn't go looking for more
- Constraints:
  - One component per file, parts used only by a parent in a kebab-case subfolder (`context/coding-standards.md`)
  - The suggestion type the new prop takes must accept every one of the seven, `AskItem` included, which spreads `AiSuggestion`
- **Deviations recorded during implementation:**
  - `AiRequestStatus` takes one **required** `suggestion` prop in place of `state`, `cancelId` and `onCancel`, not an optional one beside them: all seven callers have a suggestion, and two ways to pass the same thing would be a flag in disguise
  - The two new drawer parts are `SuggestTags.tsx` and `Summarize.tsx`, named after their buttons, as `TagSuggestions` and `SummarySuggestion` already name the parts inside them. Both return a fragment, as `Explanation` does, so the drawer's markup is the same
- Verification, on a throwaway vault on port 3100 with the fake OpenAI server:
  - All tests pass with no test file changed, apart from an import path
  - In the drawer: Suggest tags, Summarize, Explain, Ask and Optimize, each running, cancelled, failed and done; the focus after Cancel, Retry and closing an answer is where it was before
  - In the New Item form: Suggest tags and Summarize the same way
  - **Open in editor** in the vault issues list still opens the file, and gives no page refresh (its response carries no page tree)
  - 375px and 1280px, keyboard only, no console errors
  - `npm run check` passes
