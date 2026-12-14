# DevStash Notes: Items (phases 18–22, 37–39)

What to take from DevStash for these phases, adapted to the vault. Read by `/todo spec`. Sources and rules: `devstash-plan.md`. These are suggestions: the code and our screenshots win.

## 18 — Item Drawer

- A `Sheet` from the right, opened by clicking a card on every page that lists items. There is no separate item page
- Top: type icon, title, type and collections, then the action bar. Below: content, tags, details. Layout: `context/screenshots/dashboard-ui-drawer.png`
- **No extra request is needed for an item on the page.** DevStash fetches it on click, but our `DashboardItem` already holds all its content. Only the path is missing
- **State in the URL** (`?item=<id>`), so Back closes it and a link or refresh opens it. An unknown id needs its own message
- Code: highlighted and read-only. DevStash uses Monaco here too; its newer pages use Shiki, loading one language at a time, which is lighter for reading
- Notes and prompts: `react-markdown` with `remark-gfm`. Every code block has its language and a Copy button
- Text at 16px. DevStash started at 14px and had to enlarge it
- The card has its own Copy button, so the click area must not wrap it. `CollectionCard` already solves this

**Watch for**

- **Links:** `z.url()` accepts `javascript:` and `file:` addresses, in the action and in the vault schema (checked on 2026-12-14). Open only `http` and `https`
- **Markdown comes from a synced vault,** so it can't be trusted. Keep raw HTML off, which is the default
- `tsx`, `sh` and `yml` are short names that the highlighter may not know. DevStash maps them to full names

## 19 — Item Actions

- Order: Copy, Favorite, Pin, then Edit and a red Delete on the right
- Favorite and Pin change at once and go back if the action fails. `toggleFavorite` and `togglePinned` take the new value, so quick clicks are safe
- Both change `updatedAt` today, through `updateItem`. The open decision is in `todo.md`
- Delete asks first, then closes the drawer and shows a toast. DevStash says "permanently"; here it depends:
  - everything committed: "You can still find it in Git"
  - a new item or edits not yet committed: "These changes are not in Git and will be lost"
- **Commit changes** commits every pending change in the vault, not only this item. The label or tooltip should say so
- A conflicted item refuses edits (`PATH_CONFLICTED`). Show that message in the drawer
- Each action refreshes the page, and the first refresh with the drawer open scrolls the list behind it to the top. Keep its place: `code-notes.md` § Address and scroll

## 20 — Create & Edit Items

| Type | Fields besides title, description, tags and collections |
| --- | --- |
| snippet, command | language, then content in the code editor |
| prompt, note | content in the Markdown editor |
| url | address, required |
| image, file | phase 21 |

- **Create:** a dialog from New Item, with a type choice. On a type page the button says "New Snippet" and the type is already chosen
- **Edit:** in the same drawer. Save and Cancel replace the action bar. The type can't change
- Language is a list of about 30, above the content, so highlighting works while typing. Plain text by default
- Markdown editor: Write and Preview tabs, starting on Write. Code editor: grows with the text up to about 400px
- Tags: one text field, separated by commas
- Plain React state is enough; no form library. The Server Action checks everything

**Watch for**

- **Monaco must be bundled.** DevStash loads it from a CDN, which fails offline. Load it only when an editor opens
- **Unsaved text:** DevStash drops it when the dialog closes. Ask first
- A new title renames the file, but the id stays, so `?item=` keeps working
- Clearing a description leaves `description: ""` in the file (checked on 2026-12-14). Remove the key instead

## 21 — Files & Images

- Drop area or file button, a progress bar, a preview for images, name and size for files. Progress needs `XMLHttpRequest`
- Images: a grid of 16:9 thumbnails, three columns. Files: one row each with icon, name, size, date and download. Both open the drawer
- Download is a link to `/api/assets/…` with `download`
- Our upload limit is 25MB for both. DevStash uses 5MB for images and 10MB for files. Big files stay in Git history for good, so warn above a size
- Already there: the upload route, safe and unique names, and deleting the asset with its item

## 22 — Collection Management

- New and edit: a dialog with name and description. Edit and Delete are in the card menu and on the collection's page
- Delete: ask first, and say that the items stay. Afterwards leave the collection's page
- Choosing collections in the item forms: a list with search and checkboxes
- Skip favorite collections: ours are items only

## 37 — Editor Settings

- Font size (12–20), tab size (2, 4, 8), word wrap (on), minimap (off), theme. Saved on change, no Save button
- **To decide:** saved in the vault, so it follows the user and shows up as a change to commit, or on this computer. Suggestion: this computer

## 38 — Paste Box

A text box on the dashboard. It guesses the type, says so ("Looks like a command"), and shows the types as buttons to change it. Checked in this order:

1. **Link:** exactly one `http` or `https` address. Titled by host and path
2. **Command:** every line starts with `$ ` or a known tool such as `git` or `npm`. Words that are also English (`make`, `find`, `go`) count only in a short line, or next to a flag or path
3. **Prompt:** plain text that starts like a request ("You are", "Act as", "Review this") or has a placeholder such as `{{name}}`
4. **Note:** other plain text or Markdown
5. **Snippet:** everything else, titled by its first function, class or constant

- Titles stop at 80 characters. Cmd or Ctrl+Enter saves. An empty box says so
- The guess is a pure function with many tests

## 39 — Pagination

- 25 items per page, or 50 or 100, kept in a cookie. The choice appears only above 25 items
- `?page=` starts at 1; a wrong value means page 1, and a page past the end goes to the first
- **Sorting has to move to the server.** Today the browser sorts the whole list; with pages it would sort only one
