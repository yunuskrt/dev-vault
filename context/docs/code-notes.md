# Code Notes

Findings that the code relies on and can't explain in one line. Comments in the code point here. Findings about Git are in `git-vault-notes.md`.

## Opening a file

Code: `src/lib/vault/open-external.ts`, and the opener itself in `src/lib/opener.ts`, which `devvault start` uses for its address too. Tests: `open-external.test.ts`.

A browser doesn't follow a `file://` link from an `http://` page, so the server opens the file in the user's default app. This is safe only because DevVault runs on the user's own machine.

- **The command is written out in each `case`.** With a lookup table (`spawn(opener.command, …)`) Turbopack can't tell what will run, so it adds the whole project to the server output and the build warns "Dynamic filesystem access causes tracing of the whole project". Checked again with Next.js 16.5.1 on 2026-12-14: 1,913 traced files became 2,753
- **No shell.** The path is one item in a list of arguments, so a file name holding `;` or `&&` can't run as a command. The names come from a synced vault, so they can't be trusted
- **`resolveInVault` runs first,** so a path can't leave the vault as text. The real path, after links, is checked too: a link inside the vault can point anywhere. What is checked is the real file; what is opened is the path, which the system resolves to the same file
- **Nothing that runs is opened.** An opener runs some files instead of showing them: `open` runs a `.command` in Terminal, Windows `start` runs a `.js` with Windows Script Host and, where Python is installed, a `.py`, and a folder may be an `.app`. These are refused, by the extension of the path and of the real file, as are folders and, outside Windows, any file with an execute bit. A synced vault can put such a file in the conflict list. Added on 2026-12-16 after the scan
- **Nothing in `.git/` is opened.** It holds Git's own files, hooks among them
- **On Windows, `&`, `^`, `%`, `;`, `,` and `=` are refused.** Node quotes an argument only when it holds a space, and `cmd` reads the first three even inside a name, so `a&calc.md` would start `calc`. The other three separate arguments, so `setup.bat;x.md` might run `setup.bat`. Not tried on Windows
- **Windows `start` needs an empty first argument.** It reads the first quoted text as a window title, and then opens nothing
- **`runOpener` checks nothing itself.** The checks above are in `open-external.ts`. `devvault start` passes only its own `http://127.0.0.1:<port>`; any other caller must check its text first, as `&` in it would run a command on Windows
- **The process is detached and its output ignored.** The editor outlives the request, and output that nobody reads would block it in the end

## Only this computer

Code: `src/proxy.ts`, `src/lib/local-host.ts`. Tests: `proxy.test.ts`, `local-host.test.ts`.

DevVault answers only on `localhost`, `127.0.0.1` and `[::1]`, so only this computer reaches the vault and the OpenAI key.

- **The host, not only the origin.** A page on another domain can rebind its name to 127.0.0.1. Its requests then send its own name as both `Origin` and `Host`, which passes the same-origin check of the AI routes and of Server Actions. Only the host gives it away
- **`X-Forwarded-Host` is checked too.** Next.js reads it before `Host`, and a page may send its own
- **One check, in the proxy,** covers pages, routes and Server Actions. Since Next.js 16 the proxy runs in Node.js
- **The upload is skipped and checks its host itself.** For every path a proxy runs on, Next.js buffers the request body and cuts it at 10 MB (`proxyClientMaxBodySize`, `next/dist/server/body-streams.js`), and an upload may be 25 MB. Checked with Next.js 16.5.1 on 2026-12-16
- **An AI request is buffered too.** Next.js holds up to 10 MB of it in memory before the route runs. The 4 MB limit in `src/lib/ai/route.ts` stops the route from copying and parsing it, not Next.js from receiving it
- **The scripts listen on `127.0.0.1`** (`-H`), as `next dev` and `next start` listen on every network interface by default. The host check stops a browser on the network, but not a program that sends `Host: localhost`

## Server and browser

Code: `src/lib/client-boundary.test.ts`, `vitest.config.mts`.

The test follows the imports of every `'use client'` file and fails if one reaches vault, filesystem or Git code.

- **It follows `import('…')` too.** A component that loads later still runs in the browser
- **It follows a bare `import '…'` too.** It binds nothing, but the file still runs in the browser. Before 2026-12-15 the test missed these, and the import after one was misread too
- **It stops at a `'use server'` file.** The browser gets only a stub that calls the action over the network, so what the action imports stays on the server. Checked again in the Next.js 16.5.1 build on 2026-12-14: `.next/static/` has the stub and no vault code. Without this stop, any component that calls a Server Action would fail
- **Type imports don't count.** They are gone after compiling
- **`server-only` is replaced in tests.** The package throws when imported, unless the bundler sets the `react-server` condition. Vitest runs in plain Node, so every vault module would throw. The config points to the package's own `empty.js`, which is what Next.js loads on the server

**What this means for the app:**

- A module that client components use imports nothing from the vault: the sort modules, `item-types.ts`, `nav-icons.ts`, `ui-classes.ts`
- The server reads the vault and passes plain data down as props. An icon is a function and can't be passed, so the server sends its key and `nav-icons.ts` looks it up
- Labels such as "2d ago" are made on the server. The browser's clock differs, and React reports text that doesn't match
- Item lists are sorted and cut into pages on the server, from `?sort=` and `?page=` in the address and the page size in a cookie. So an item may exist and not be on the page: the drawer gets it from the server as `linkedItem`. All Collections is still sorted in the browser, so the server sends it in the order the sort menu starts with. Otherwise it jumps when the page loads

## Slugs

Code: `uniqueSlug` in `src/lib/vault/writer.ts`, `createItem` in `src/lib/vault/mutations/items.ts`. Tests: `writer.test.ts`, `mutations/items.test.ts`.

`uniqueSlug(title, taken)` tries `name`, `name-2`, `name-3` until `taken` says no. **The answer must depend on the name it is given.** If `taken` is always true the loop never ends, and because it isn't async it stops the whole server, not one request.

An image or file item is the trap. Its file is named after the asset, not the slug, so "is this path taken?" gives the same answer for every name. `createItem` doesn't ask. It creates the file only if it isn't there, and reports `ITEM_EXISTS` when it is, instead of trying the next name.

**"Taken" means on disk, not loaded.** `takenNames` lists the folder: files that DevVault couldn't read, links and folders count too, in lower case, because macOS and Windows see `A.md` and `a.md` as one file. Picking names from the loaded items once replaced the user's own files. The file is then created with the `wx` flag, which fails when something is there, so a file added after the look is safe as well.

A title with no Latin letters or digits gives an empty slug. The file would be named `.md`, which the reader skips as hidden, so `item` is used instead.

## Saving a file

Code: `replaceFile` and `writeTextFile` in `src/lib/filesystem/read-write.ts`. Tests: `read-write.test.ts`. Measured on 2026-12-17.

**A plain `writeFile` empties the file first.** While one process saved a note without a pause, 19,102 of 86,000 reads found it empty. When a save failed part-way, as on a full disk, the old text was gone and only a part of the new one was there. So DevVault writes a draft and renames it into place: the old text stays until the new one is complete and on the disk. The same test then found no empty file in 924,400 reads, at about 5 ms a save.

- **Drafts are in `.devvault/cache/`.** The vault's `.gitignore` ignores it, and Commit never takes a file from there. A draft beside the note, left by a crash, would be committed
- **Windows can refuse the rename** while another program, such as a virus scanner, has the file open. DevVault tries 10 times in about a second, then reports the error and keeps the old text
- **A rename would replace a read-only file too**, so DevVault asks first whether it may write there. It also keeps the file's permissions
- **What is lost:** the file is a new one for the system, so its creation date and a Finder tag don't survive a save. DevVault uses neither
- **`~/.devvault/settings.json` is saved the same way,** with its draft beside it: `saveVaultPath` in `settings.ts`
- New files are written directly, as there is no old text to lose: `writeNewFile` in `writer.ts`

## Frontmatter

Code: `src/lib/markdown/frontmatter.ts`, `toItemFrontmatter` in `src/lib/vault/schema.ts`. Tests: `frontmatter.test.ts`, `reader.test.ts`.

Reading a file and writing it back unchanged must give the same bytes. Otherwise every save shows up in Git as a change nobody made.

- The keys have a fixed order. Empty lists, missing fields and flags that are `false` are left out
- `lineWidth: 0` stops long text from being wrapped, so a change in a description is one changed line
- Short lists stay on one line: `tags: [react, hooks]`
- Line endings are always LF. CRLF is changed when a file is read. Otherwise the opening `---` isn't recognised, the whole file counts as body, and the item doesn't load

**A save keeps what the app doesn't know.** Code: `keptParts` and `writeItem` in `src/lib/vault/writer.ts`. Tests: `mutations/kept-files.test.ts` § what a save keeps.

- A key the app doesn't write, such as `source: book`, stays. It goes after the known keys, in the order the file had it
- Its value is kept, not its formatting: a comment in the YAML is lost, and a list is written on one line
- The text below the `---` of a link or an image stays. Those types have no content, so the body is the user's own
- An emptied description removes the key, instead of leaving `description: ""`

Before phase 20b an edit or a Favorite dropped both. Checked on 2026-12-14 with a link that had `source: book` and "My own text" below it.

The library is `yaml`, not `gray-matter`. The last release of `gray-matter` is from April 2021, and it adds little to the code in this file.

## Serving assets

Code: `resolveAssetPath` in `src/lib/vault/assets.ts`. Tests: `assets.test.ts`.

Three checks, because each one alone leaves a gap:

1. The path starts with `images/` or `files/`. Otherwise `.devvault/config.json` could be read over HTTP
2. `resolveInVault` refuses a path that leaves the vault through `..`
3. The real path, after following links, is still in the vault. A link inside the vault that points to `/etc/passwd` passes the first two, because they only look at the text of the path

**The browser keeps a file, but asks each time whether it changed.** The answer is `no-cache` with an `ETag` from the size and the date, and 304 when both are the same. The date is read before the content: the other way round, a change in between would pair the old content with the new date, and the browser would keep it.

**The same size and date are in the address, as `?v=`.** The browser shows a picture it already has on the page without asking, whatever the headers say. Delete `photo.png`, upload another `photo.png`, and the card showed the deleted one until a reload. A new address for every change avoids that. The route ignores `?v=`. Code: `versionOf` in `src/lib/filesystem/read-write.ts`.

An unknown file type is sent as `application/octet-stream`, so the browser downloads it instead of showing it.

**Every failure gets the same 404 with the same text.** A `VaultError` would name the reason, and the answers would then tell "outside the vault" apart from "no such file", which shows what exists. Code: `src/app/api/assets/[...path]/route.ts`.

**An SVG or HTML file can hold scripts.** They would run as part of DevVault, so the response turns them off with `Content-Security-Policy` and `X-Content-Type-Options`. Two things are allowed, or an SVG looks wrong at full size: inline styles, without which one that uses `<style>` turns black, and `data:` images, which are pictures stored inside the file. Neither can reach another site, as every other source stays `'none'`.

## UI libraries

- **An icon with a label needs `role="img"`.** lucide hides an icon from screen readers unless it has a label, and a label on an `<svg>` alone isn't read reliably. Code: `TypeIcon.tsx`
- **Radix `SelectValue` is empty in server HTML.** It learns the label only when the list opens, so the button is blank until the page loads its JavaScript. Passing the label as a child fixes it. Code: `SortSelect.tsx`. Checked again with `radix-ui` 1.8.4 on 2026-12-14
- **`tailwind-merge` replaces a class only under the same prefix.** `max-w-3xl` doesn't replace the base `sm:max-w-sm`: both stay, the base one wins on a wide screen, and nothing warns. Write `sm:max-w-3xl`. Code: `ConflictDialog.tsx`. Checked again with 3.7.3 on 2026-12-14

## Address and scroll

Code: `src/hooks/useItemParam.ts`, `src/hooks/useKeepScroll.ts`.

**The first refresh after `pushState` adds a parameter scrolls the page to the top.** Next.js counts the search parameters as part of the page's identity, but `pushState` changes only the address. The next refresh brings back a page with `?item=…`, which Next.js takes for a new one and scrolls to. It does this for a Server Action that revalidates and for `router.refresh()`. The page's own state, such as the sort order, stays.

Measured on Next.js 16.5.1 on 2026-12-14, on the dashboard scrolled to 600: 0 after a refresh with the drawer opened from a card. It stayed at 600 with the drawer closed, and when the page was loaded with `?item=` already there.

**`useKeepScroll` undoes that scroll.** While the drawer is open it listens for `scroll` on `<main>` and puts the old position back. A scroll event comes before the browser paints, so nothing moves on screen. This is safe because the drawer blocks the user from scrolling the list. Measured the same day on the dashboard scrolled to 350: every painted frame stayed at 350, and it was 350 after closing.

It uses `useLayoutEffect`, because the listener must be gone before a link in the drawer opens the next page, which has to start at the top.

**A refresh also removes our own data from `history.state`.** Without that data, closing replaces the address instead of going back, which leaves one extra Back step. So `useItemParam` puts the mark back after each render. It copies the whole state, as Next.js keeps its own data there too. Tested on 2026-12-14 with one and three saves, after Forward, and after a reload.

**`useSearchParams` falls behind the address while an action runs.** React holds back every later transition until the action has finished, and Next.js changes the search parameters in one. With a request slowed down to 2 seconds, the drawer opened 2.3 seconds after the click, during a commit and during a sync. Closing it during a save waited too.

So `useItemParam` reads the address itself, with `useSyncExternalStore`, whose updates aren't transitions. `useSearchParams` gives only the value for the server's HTML. `pushState` and `replaceState` send no event, so `openItem` and the closing call the listeners. The item counts only when `usePathname` matches the address: Back during a sync changes the address at once and the page seconds later, and the drawer would open over the wrong page. Measured on 2026-12-14: the drawer opens in about 25 ms during a commit and a sync, closing takes only its animation, and the scroll position, the focus and Back stay right when the save finishes after the drawer has closed.

## Navigation

Code: `src/components/dashboard/NavigationProvider.tsx`, `src/hooks/useNavigate.ts`, `src/hooks/useItemSort.ts`, `src/lib/latest-navigation.ts`.

**DevVault asks whether the server is there before it goes anywhere.** When the request for a page fails, Next.js opens the address the normal way, and the browser's error page replaces the app with everything typed in it (`fetch-server-response.js`, Next.js 16.5.1). So `NavigationProvider` asks `/api/ping` first and stays on the page when nothing answers.

**There is one provider, not a transition per link.** React runs all transitions together, so a link's own `isPending` stays true until a newer click has finished too, and both links would spin. The provider keeps what was clicked last in `useOptimistic`, and React puts it back to null when the page has changed.

**`startNavigation` cancels an older click that still waits for the ping.** Ignoring its answer isn't enough: React holds a newer page back until the older async transition has ended, so the request itself is aborted. Measured on 2026-12-16 with a first ping of 6 seconds: the second click took 5.6 seconds without the abort and 0.1 with it. `openItem` and Back cancel too, as they are where the user is now.

**The sort isn't written into the address before its list is there.** `useItemSort` keeps the choice in its own state and loads again when a card has dropped the request. Writing the address first was tried on 2026-12-16, and it hung: it leaves a history entry whose address and page don't belong together. After a reload and Back, Next.js loaded that entry twice, and any action during the second load left the page stuck.

**Only an open item brings a dropped sort back.** A link or Back on the same list is a newer choice, so `useItemSort` forgets the sort. It tells a link by `pending.source`, which only an item from a search doesn't have. It tells Back from closing the drawer by the address: closing returns to the one where the sort was chosen.

**Closing a card opened during a slow sort goes back to the old order's entry.** The hook then shows the list it already has in the new order and loads the address again. Both the address and the list must have the new sort before the choice counts as done: after Back the address changes first, and the list a moment later.

## Back with unsaved changes

Code: `src/hooks/useBackGuard.ts`, used by `ItemDrawer.tsx` while the edit form has changes.

**Back can't be stopped.** When `popstate` fires, the browser has already moved to the entry before. So the hook puts the item's entry back with `pushState`, and then asks. Discard lets the next Back through and goes back once more, so one Back press still leaves the page.

**It must run before Next.js.** Next.js listens for `popstate` on `window` and would show the page before. On `window` itself the listeners run in the order they were added, and `capture` doesn't change that: measured in Chrome 159 on 2026-12-14. So `useBackGuard.ts` adds its listener when the file loads, and `DashboardShell.tsx` imports it, which happens on every page before Next.js adds its own after hydration. The listener stops the event, so neither Next.js nor `useItemParam` hears of it. Next.js 16.5.1: `node_modules/next/dist/client/components/app-router.js`, `onPopState`.

**The state that goes back must be the entry's own.** Next.js keeps its data in `history.state` and reloads the page on an entry without `__NA`. Its patched `pushState` passes a state with `__NA` straight through, without telling the router. The hook copies the state after every render, as a refresh writes new data into it.

Back that leaves the app for another site fires no `popstate`. There `beforeunload` asks, through `useLeaveWarning`.

## Escape in the code editor

Code: the Escape effect in `src/components/dashboard/item-form/CodeEditor.tsx`.

**Radix hears Escape before CodeMirror.** The dialog and the drawer listen for `keydown` on `document` in the capture phase, so they close before the editor sees the key. Calling `preventDefault` in `onEscapeKeyDown` keeps them open, but CodeMirror then ignores the key too: it skips an event whose default was prevented (`eventBelongsToEditor` in `@codemirror/view` 6.44).

**So the editor listens on `window`, in the capture phase,** which comes before `document`. For an Escape inside the editor it does CodeMirror's work itself and stops the event:

1. An open list of suggestions closes (`closeCompletion`)
2. Otherwise Tab is freed (`setTabFocusMode(true)`), and the next Tab leaves the editor
3. The Escape after that goes through, and the dialog or drawer closes, or asks first

Any other key, apart from Tab and the modifiers, gives Tab back to indenting, and so does leaving the editor. Without the second, coming back with Shift+Tab finds Tab still moving on and the first Escape closing the form. Checked on 2026-12-14 with `@codemirror/view` 6.44.3 and `radix-ui` 1.8.4.

## Command palette

Code: `src/hooks/usePaletteMark.ts`, `CommandInput` in `src/components/ui/command.tsx`.

**`cmdk` marks the first row again after every letter.** Its input keeps the query in its store, and each change of it selects the first row. We want the mark to stay on the row the user moved to, so `CommandInput` gives `cmdk` an empty `value` and puts our own `<input>` inside it with `asChild`. Our attributes win there, and `cmdk` still adds its role and ids.

**A mark that we set ourselves is not told to a screen reader.** `cmdk` updates `aria-activedescendant` only for moves it made itself: not when the palette opens, and not when the marked row disappears. The hook writes that attribute after every render. `CommandInput` sets it to `undefined`, so React never writes over it.

**It also scrolls only for the arrow keys.** The hook scrolls when the query changes, but not for every move of the mark: a list that scrolls under a still mouse would mark the next row.

Read in the source of `cmdk` 1.1.1 on 2026-12-15.

## Dependencies

**`package.json` overrides `postcss-selector-parser` for `@tailwindcss/typography`.** The plugin pins 6.0.10, which has a moderate advisory (GHSA-rj75-hqrm-r3gf, fixed in 6.1.5). It only reads our own CSS at build time, so nothing was at risk, but `npm audit` should stay clean. Checked with 0.5.20 on 2026-12-14. Remove the override once the plugin ships a newer version.

**ESLint 10 works, although three plugins don't say so.** `eslint-plugin-react`, `-import` and `-jsx-a11y`, which `eslint-config-next` 16.5.1 brings, name ESLint 9 as their newest, so `npm install` warns and `npm ls eslint` calls it invalid. Checked on 2026-12-17 with 10.17.0: the same rules are active as with 9.39.5, and a file with 16 planted mistakes got the same 16 reports. ESLint 10 needs Node 22.13, one more than DevVault itself. Only developers need it.

## The package

Code: `scripts/build-package.ts`, `scripts/package-checks.ts`. Tests: `package-checks.test.ts`, `npm run test:package`. Read in the source of Next.js 16.5.1 on 2026-12-17.

**The build writes its own folder into two files,** `.next/required-server-files.js` and `.json`, as `appDir`, `repoRoot`, `outputFileTracingRoot` and `turbopack.root`. That path holds the user name of whoever built the package. No other packed file has it.

**Nothing needs it to run.** `next start` loads the config again from `next.config.ts` in the folder it is started in (`server/next.js`). From the JSON file it reads only `isExperimentalCompile`, `trustHostHeader`, and the config as a fallback when there is no server around the route. The `.js` file is for the edge runtime, which DevVault doesn't use.

**So the build replaces it with `.`,** the folder the app is started in. `npm run test:package` fails when a packed file holds the project's path or the home folder, also with the doubled backslashes of JSON on Windows. Look at both again after an upgrade of Next.js.

## Ctrl+C on Windows

Code: `src/cli/stop-app.ts`. Tests: `stop-app.test.ts`. Read in Node's documentation on 2026-12-17, not tried on Windows.

**`child.kill('SIGINT')` is no request there.** Windows has no signals, so Node ends the program at once, like `SIGKILL`. On macOS and Linux the app gets the signal and finishes what it is doing.

**The console has told the app already.** Ctrl+C goes to every program in the console, so Next.js starts to close by itself. A `kill` on top of that would cut off a save or a commit in the middle. So on Windows `devvault start` only waits, and ends the app after the same 5 seconds as elsewhere.

**A script can't send that Ctrl+C.** `npm run test:package` and the end-to-end test end the app on Windows with `taskkill`, so the way it stops there is only unit tested.

## Skipping the checks

Measured on 2026-12-16 with Next.js 16.5.1 and Tailwind CSS 4. Code: `scripts/verify.ts`, `scripts/fingerprint.ts`. Tests: `src/lib/fingerprint.test.ts`.

**`npm run verify` skips the checks when the same code has passed them.** "The same" is a hash of the name and contents of every file that Git doesn't ignore, committed or not, with the installed packages and the versions of Node and Git. It is saved in `node_modules/.cache/devvault/`, only after everything passed, and only if nothing changed during the run. `npm run verify -- --force` runs the checks anyway.

**Markdown and `.claude/` are left out,** as `/feature review`, `/todo done` and `/feature complete` edit them after the checks. Prettier ignores both, and no test reads them.

**Tailwind did read them.** It looks for class names in the whole project, so a class that a document only mentions got into the CSS, and a background picture that doesn't exist, named in a document, made the build fail. `globals.css` now says `source('../')`, which is `src/`. The CSS lost 10 classes that only other files mentioned.

**The website is checked apart.** `site/` is left out of the app's hash, and gets a hash of its own, with `eslint-rules/` as its lint uses the app's comment rule, saved as `verified-site.json`. So a change to the website doesn't re-run the app's end-to-end tests, and a change to the app doesn't rebuild the website.

**Ignored files aren't counted,** `.env.local` among them. The end-to-end tests set their own environment.

## The website's metadata

Measured on 2026-12-20 with Next.js 16.5.1, in `site/`. Code: `site/src/lib/metadata.ts`, `site/src/app/layout.tsx`.

**`metadataBase` is the origin only,** `https://yunuskrt.github.io`. Next.js adds the base path to an image's address, so with `/dev-vault/` in `metadataBase` too, the shared image came out as `/dev-vault/dev-vault/…`. Page addresses get no base path from Next.js, so `sharedMetadata` adds it.

**Every page names the shared image itself.** A page's `openGraph` replaces the layout's whole, and an `opengraph-image.png` in `app/` then no longer showed on the docs pages. So the image is imported from `site/src/assets/screenshots/` and listed in each page's metadata.

**No `robots.txt`.** Crawlers read it only at the root of the domain, `yunuskrt.github.io/robots.txt`, which this repository doesn't serve.

**The 404 page logs two font warnings in Chrome,** "preloaded using link preload but not used". `404.html` holds no font preload; the browser adds both from the page's data after it has loaded and drawn its text, so they come too late to be used. Home and the docs have them in the HTML and log nothing. Turning off `preload` in `site/src/lib/fonts.ts` would stop the warning, but it would also slow the fonts on every other page, so it stays. Look again after an upgrade of Next.js.
