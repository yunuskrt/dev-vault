# Manual Testing — 30d Real Checks

What an automatic test can't do: a real window switch, the browser's own file chooser, Safari, and a phone. Follow it top to bottom. Each step says what to do and what you should see. If anything differs, stop and report the step number with what you saw.

**You need:** this Mac with Safari, Xcode's Simulator, and an Android phone with a cable if you have one. Roughly 20 minutes; that is a guess, as nobody has run the whole guide at once yet.

## Results

| Step | Who | Date | Result |
| --- | --- | --- | --- |
| 1.1 Another program and back | Claude | 2026-12-16 | ✅ In a real Chromium window: macOS brought it back to the front, it asked the server, and the new note showed |
| 1.2 The file chooser | Nobody | 2026-12-16 | ⏭ Not run: the user chose to leave it out. Only tried in Chromium with sent focus events, without the real file chooser |
| 2.1–2.6 Safari on the Mac | Nobody | 2026-12-16 | ⏭ Not run: the user chose to leave it out, so Safari on the Mac is unchecked. Safari takes orders from a program only with "Allow remote automation" on, a setting Claude didn't touch |
| 3.1 Sizes and edges | Claude | 2026-12-16 | ✅ iPhone 17, iOS 27.0, measured inside Safari: every control on the dashboard, a list, the drawer and the note form at least 44px high, nothing past the edge. ❌ at first for **Write** and **Preview** (25px) and **Open** in the toast (24px). Both are fixed; the tabs were measured again there, the toast only in Chromium. Menus, select lists and the switch in Settings weren't opened here; they were measured and fixed in Chromium |
| 3.2 Focus and keyboard | Claude | 2026-12-16 | ✅ The form opens with the focus in Title and the keyboard up. **Open** in the toast moves the focus into the drawer |
| 3.3 Toast and Commit | Claude | 2026-12-16 | ✅ The "Created" toast ends at 74px from the top, **Commit changes** starts at 634px and is fully on the screen |
| 3.4–3.6 By finger | Nobody | 2026-12-16 | ⏭ Not run: the user chose to leave it out. Claude's clicks came from a script, so real taps, scrolling and Copy are unchecked |
| 4 Android | | 2026-12-16 | ⏭ No phone was connected |
| A real iPhone | | | ⏭ Not possible: the app answers only on this computer |

## Part 0 — Setup

In the project folder. Your own vault isn't used, and `npm run dev` on port 3000 can stay on.

```bash
export CHECK=$(mktemp -d)
mkdir "$CHECK/vault"
DEVVAULT_PATH="$CHECK/vault" npm run seed
git -C "$CHECK/vault" init
git -C "$CHECK/vault" add -A
git -C "$CHECK/vault" commit -m "Seed the vault"
npm run build
DEVVAULT_PATH="$CHECK/vault" npx next start -H 127.0.0.1 -p 3100
```

Keep that terminal open. In a **second terminal** in the project folder, run this with the folder that `echo $CHECK` prints in the first one:

```bash
export CHECK=<that folder>
```

## Part 1 — Coming back to the window

In any browser on the Mac, at `http://localhost:3100/items/note`.

**1.1** Switch to the second terminal and write a new note there. Then click the browser window.

```bash
cat > "$CHECK/vault/notes/from-the-editor.md" <<'NOTE'
---
id: from-the-editor
title: From the editor
type: note
createdAt: 2026-08-01T12:00:00Z
updatedAt: 2026-08-01T12:00:00Z
---

Hello.
NOTE
```

**Expect:**

- "From the editor" appears in the list within a second or two, without a reload
- The sidebar says "1 uncommitted"

**1.2** Open `http://localhost:3100/items/image`, click **New Image**, then **Choose file**. While the file chooser is open, run `rm "$CHECK/vault/notes/from-the-editor.md"` in the second terminal. Go back and **cancel** the chooser. Then click **Choose file** again and pick any small image.

**Expect:**

- After Cancel the form is still open, and "1 uncommitted" in the sidebar behind it goes away
- After choosing, Title holds the file's name
- Switch to the terminal and back once more: the form, its title and the file are still there

## Part 2 — Safari on the Mac

In Safari, at `http://localhost:3100`.

**2.1 Create.** Go to **Note** in the sidebar, click **New Note**, type a title and some text, and click **Save**. **Expect:** a toast `Created "<title>"` at the bottom right, and the card in the list.

**2.2 Edit.** Click **Open** in the toast, then **Edit**. Change the text and save. **Expect:** the drawer shows the new text, and `cat "$CHECK"/vault/notes/<file>.md` has it too.

**2.3 Search.** Type `docker` in the search field. **Expect:** two results. The arrow keys move through them, and Enter opens one in the drawer.

**2.4 Upload.** Go to **Image** in the sidebar, click **New Image** and drop a picture on the form. **Expect:** it is saved and the picture shows in the list.

**2.5 Keyboard.** Reload and press Option+Tab, as Safari skips links with Tab alone. **Expect:** "Skip to content" shows at the top left. Enter, then Option+Tab, goes to the first control of the content. Cmd+K opens the command palette, and Escape closes it.

**2.6 Copy.** Open any snippet and click **Copy**. Paste into the terminal. **Expect:** the toast "Content Copied To The Clipboard", and the whole snippet.

## Part 3 — Safari on a simulated iPhone

```bash
open -a Simulator
xcrun simctl boot "iPhone 17"
xcrun simctl openurl booted http://localhost:3100
```

The first start can take some minutes, and the page is slow until it has settled. If `boot` says that it's already booted, go on.

**3.1 Sizes.** Look at the dashboard, a list, the drawer and the **New Note** form. **Expect:** every control is easy to hit, and nothing is cut off at the right.

**3.2 Focus.** Open **New Note**. **Expect:** the cursor is in Title and the keyboard is up.

**3.3 Toast.** Save the note and tap **Open** in the toast at the top. **Expect:** the drawer opens, and **Commit changes** is fully on the screen at the bottom.

**3.4 Scroll.** Scroll a list halfway down, open an item, scroll inside the drawer and close it. **Expect:** only the drawer scrolls while it is open, and the list is where it was.

**3.5 Copy.** Open a snippet and tap **Copy**. **Expect:** the toast "Content Copied To The Clipboard".

**3.6 Type.** Tap **Edit** in the drawer and then the text. **Expect:** the keyboard doesn't hide the line you type in, and the page doesn't zoom in.

## Part 4 — An Android phone by cable

Turn on USB debugging on the phone, connect it and accept the question on its screen.

```bash
adb devices
adb reverse tcp:3100 tcp:3100
```

Open `http://localhost:3100` in Chrome on the phone and repeat 3.1 to 3.6. **Expect:** the same.

## Clean-up

1. Stop the server in the first terminal with Ctrl+C
2. `rm -rf "$CHECK"`
3. `xcrun simctl shutdown "iPhone 17"`
4. With a phone: `adb reverse --remove-all`

## Troubleshooting

| What you see | Likely cause |
| --- | --- |
| Your own items | `DEVVAULT_PATH` wasn't set on the command line. Stop, and don't save anything |
| "This site can't be reached" on the phone | `adb reverse` wasn't run, or the cable was pulled out |
| An old version of the page | The build is older than the code. Run `npm run build` again and restart |
| Coming back changes nothing | A form with unsaved text is open, or the last refresh was under two seconds ago |
