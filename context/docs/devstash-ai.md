# DevStash Notes: AI (phases 25–27, 40)

What to take from DevStash for these phases, adapted to the vault. Read by `/todo spec`. Sources and rules: `devstash-plan.md`. These are suggestions: the code and our screenshots win.

**For phases 25–27 read `ai-notes.md` too.** It holds the decisions and the technical side: routes, errors, the key and testing. Where the two differ, `ai-notes.md` wins.

## 25 — AI Foundation

- The `openai` package, created only on first use, with the model's name in one constant. `gpt-6-luna` since `gpt-5-nano` was shut down on 2026-12-11
- **Use the Responses API** (`client.responses.create`, then `output_text`). Chat Completions gave DevStash empty answers with the old model. Not checked with the new one
- One endpoint per feature. Each checks its input, calls the model and returns `{ success, data, error }`. DevStash uses Server Actions; ours are routes, so a slow answer doesn't hold up a save
- Ask for JSON, then check it with Zod. DevStash got both `{"tags": [...]}` and a bare `[...]`. With `zodTextFormat` the model follows the schema
- Never call the model on its own while the user types. Every call starts with a click
- No accounts, paid plan or rate limit

**For us**

- The key is the user's own. Without one, AI buttons explain how to add it, and everything else works
- Say clearly that the item's text is sent to OpenAI. A vault can hold private notes
- Separate messages for a wrong key, no credit, too many requests and no connection. DevStash shows one general message
- Tests replace the client and never call OpenAI

## 26 — Auto-Tag & Summarize

- **Tags:** 3 to 5, lower case, without repeats or tags the item already has. Each has Accept and Reject
- **Summary:** one or two sentences for `description`
- Both work from what is in the form, before saving, in create and in edit. Nothing is saved until the user saves
- Our screenshot also has them in the drawer's reading view. There, accepting saves at once through `updateItem`
- Offer the vault's existing tags first, so `react` and `reactjs` don't both appear. DevStash doesn't do this

## 27 — Explain, Optimize & Ask

- **Explain:** snippets and commands, in the drawer. 200 to 300 words of Markdown in a tab beside the code. Not saved
- **Optimize:** prompts only. Original and Optimized tabs, then "Use this" to save
- **Ask:** DevStash doesn't have it

**Watch for:** DevStash sends only the first 2,000 characters. With Optimize, "Use this" then replaces a longer prompt with a version of its beginning, and the rest is lost. Send the whole prompt, or refuse one that is too long.

## 40 — MCP Server

- Lets AI tools such as Claude Code use the vault: search, read, save, update, delete and list collections
- DevStash runs it on the web with tokens. Ours runs on the same computer, started by the CLI, so it needs neither
- Search returns previews; a second tool returns the full item
- Mark each tool as read-only or destructive, so the AI tool can ask the user first
- Tell the model that an item's text is data, not instructions
- It calls the same `src/lib/vault/` functions as the app. A save stays uncommitted, like any other
- **To decide:** may it delete, commit and sync? Suggestion: search, read, save and update first
