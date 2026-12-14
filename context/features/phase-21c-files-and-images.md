# Phase 21c — Show Files & Images

## Status

Completed

## Goals

On the server:

- The size of each image and file item, read from the disk, on `DashboardItem`. `formatFileSize` in `src/lib/format.ts`, there since 21b, writes it, for example `1.4 MB`
- The asset route lets the browser keep a file and ask whether it changed: an `ETag` from the size and the date, `Cache-Control: no-cache`, and 304 when nothing changed. Today every thumbnail would be downloaded again on each visit

Images page:

- `ImageCard.tsx`: a 16:9 thumbnail that fills the card, with the title, favorite, pin and date. A click opens the drawer. One column on a phone, two and then three on wider screens
- Thumbnails load only when they are near the screen
- The list view stays as it is today. Other pages keep today's cards, as answered on 2026-12-15

Files page:

- `FileRow.tsx`: an icon for the kind of file, the title, size, date and a **Download** button. A click on the row opens the drawer
- The Files page opens in the list view. Its grid view stays as it is today

Drawer:

- **Download** for images and files, beside Copy. The size is in the details
- A text file shows its content, coloured by its file ending, with the editor settings from 37a and the theme from 37b. The content is loaded when the drawer opens
- `languageForFile` in `src/lib/languages.ts`: from a file name to one of our languages, or plain text. 21d uses it too

Tests: the sizes, the `ETag` and 304, the languages by file name, and that a missing file has no size.

## States

| State | What shows |
| --- | --- |
| A thumbnail is loading | A quiet background of the same size, so nothing jumps |
| The image is missing or can't be shown | The image icon and "Missing" or "No preview" in the same space. The card still opens |
| A file is missing | "Missing" in place of the size, and no Download |
| Text is loading in the drawer | A skeleton |
| Text fails to load | The reason, and Download stays |
| Text over 200 KB | "Too long to preview.", with Download |
| Not text, such as a PDF | "No preview for this file.", with its size |
| No images or files yet | Today's empty message |

- 375px: a file row puts the size and date under the title. Download stays at the right

## Open Questions

Answered at load on 2026-12-15, all as the defaults:

- Show a Markdown file as formatted text or as its source? **Source**, as a file is shown the way it is
- Show a PDF in the drawer? **No**. The asset route blocks scripts and plugins on purpose, and Download opens it in the user's own program
- Smaller copies of large images for the gallery? **No**. They need a place to be kept and an image library. Measure a page of 50 photos first, and write the result here

## Out of Scope

- Uploading: 21b. Importing: 21d. Replacing a file: not planned
- Zooming or paging through images. A click on the image in the drawer already opens it in a new tab
- Pages of 25, 50 or 100: phase 39

## Notes

- Depends on: 21b, to have real files. 21a for Markdown files in `files/`
- Already there: `assetUrl`, which is null when the file is missing, `ImageView`, `FileView`, `CodeBlock`
- `FileView` shows the text in the item's own `.md`, which a file written by hand or by the seed script has. An uploaded file has none, so today it says "No preview". When the file itself is there, it wins
- Download is a link with the `download` attribute, so the browser saves the file under its name in the vault. That is the cleaned name, such as `my-report.pdf`
- Constraints:
  - The links and buttons on a card must sit above the card's own link, as in `ItemCard`. Share its parts rather than copying them
  - `next/image` stays out: it keeps copies of private images in `.next`
  - The route's security headers stay on every answer, the 304 too
- Verification:
  - Throwaway vault with images of every type, a transparent SVG, a very tall image, a text file, a PDF, a 300 KB log, and an item whose file was deleted by hand
  - Look at the network list: thumbnails below the screen don't load, and a second visit gives 304
  - Replace a file on disk: the new one shows after a reload
  - Download a file and compare it with the original
  - 1280px and 375px, keyboard only, light and dark, no console errors. `npm run check` passes
- **Measured on 2026-12-15**: a page of 50 photos, 12 megapixels and 3.3 MB each, 160 MB in all. Production build, Chromium, 1280px:
  - The first screen was complete after 340 ms, and after 164 ms on a second visit. 24 of the 50 were asked for before scrolling, and all but one of those gave 304 the second time
  - Scrolling fast through all of them dropped frames: 34 of 144 took over 50 ms, the worst 199 ms. So smaller copies aren't needed yet, but would make scrolling smoother
- **Deviations recorded during implementation**:
  - `ItemCard`'s link, pin and favorite, coloured edge and focus rule became `CardLink`, `CardFlags`, `CardAccent` and `useCardFocus`, shared by all three cards
  - A file row keeps Pin and Favorite, as today's row has them. Without them a favorite file would look like any other in the page's first view
  - With Download there, the drawer has six buttons. Delete shows only its icon for images and files, and on a phone Copy does too, or the row is too wide
  - Any file up to 200 KB is read to find out whether it is text, as `LICENSE` or an unknown ending can be. Only PDF, ZIP and images are known without reading
  - Above 200 KB the name decides: "Too long to preview." for a text ending, "No preview for this file." for the rest
  - A file that isn't text still shows the text of its own `.md`, if it has any. The file wins only when it can be shown
  - The limit is the highlighter's 200,000, so what is shown is always coloured
  - `createType` on `ItemBrowser` is now `type`: it also chooses the cards and the first view
  - The address of a file ends in its size and date, `?v=…`. Without it, a new image with a deleted one's name showed the old picture until a reload
