# Phase 37b — Editor Themes

## Status

Completed

## Goals

- A **Theme** select in the settings page's Code editor section, saved like the other settings. Default: GitHub, as today
- `src/lib/code-editor/themes.ts`: the list of themes. Each is a light and a dark one from `shiki`, and the app shows the one that fits its mode. The list: GitHub, One, Catppuccin, Solarized, Gruvbox and Rosé Pine
- The colours for the code editor come from the same `shiki` theme as the drawer's, so both show the same theme: comment, keyword, string, constant, entity, tag, variable and invalid, as in 20c
- The drawer's code, Markdown code blocks included, and the preview on the settings page change at once when the theme changes. Each theme is loaded only when it is chosen
- The code keeps the app's background. Only the text colours change

Tests: every theme in the list exists in `shiki`, with a light and a dark one, and each gives a colour for every role.

## States

| State | What shows |
| --- | --- |
| A theme fails to load | The code without colours, as when a language fails in 20c. The select keeps the choice |
| A saved theme isn't in the list, such as one removed later | GitHub |
| A theme has no colour for a role | The text colour |

## Open Questions

Answered at load on 2026-12-14:

- Which themes? **The six above**. Each has a light and a dark one in `shiki`, and six is enough to choose from without a long list
- Does the code take the theme's background? **No**. The code stays part of the drawer and the form, and a light background in the dark app would glare

Default that stood at load:

- Are the role colours read from the theme while the app runs, or written into the code? **Read while it runs**, from the `shiki` theme already loaded for the drawer. A test checks each theme gives every role

## Out of Scope

- Light and dark mode for the whole app: the app is dark, and its mode isn't a setting here
- A theme for the Markdown text box
- Themes of your own

## Notes

- Depends on: 37a, for the settings, the page and its preview
- Today the drawer's `src/lib/highlighter.ts` loads `github-light` and `github-dark` only. A chosen theme is loaded on first use, and the highlighted lines are kept per theme, so going back is instant
- The editor's colours are CSS variables in `code-editor.module.css`. A theme sets the same variables, so `highlight-style.ts` stays as it is
- A `shiki` theme names colours by TextMate scopes, such as `comment` or `entity.name.function`. Each role takes the colour of the first scope that matches, the same way the drawer would colour it
- Checked on 2026-12-14 with the installed `shiki`: the pairs are `github-light`/`github-dark`, `one-light`/`one-dark-pro`, `catppuccin-latte`/`catppuccin-mocha`, `solarized-light`/`solarized-dark`, `gruvbox-light-medium`/`gruvbox-dark-medium` and `rose-pine-dawn`/`rose-pine`. A theme file is 8 to 56KB
- Measured the same day on a dark grey like the app's (`#171717`): plain text has a contrast of 5.7 or more in every dark theme. Comments are weakest in Solarized, at 3.3; GitHub's, which we have today, are at 3.7. The themes' own colours stay as they are
- Constraints:
  - Nothing from a CDN: themes ship with `shiki` in the app
  - A theme change must not rebuild the editor or lose its text, cursor or undo
- Verification:
  - Run against a throwaway vault
  - Choose each theme: the preview, the form and the drawer change together, and the colours match between editor and drawer for the same code
  - Look at the network list: a theme's file loads only when it is chosen
  - Block a theme's file: the code shows without colours, and nothing breaks
  - 1280px and 375px, keyboard only, no console errors. `npm run check` passes
- **Deviations recorded during implementation**:
  - 24 roles instead of the eight from 20c. Other themes also colour functions, types, operators and more on their own, and with eight roles only 44–71% of the characters matched the drawer. Now it is 62–76% of the same samples, and 85–95% of a short React hook in the browser
  - The match between the editor and the drawer is close, not exact: they split code with different grammars, so some words differ
  - `highlight-style.ts` was rewritten for the new roles. GitHub's colours in the editor moved a little too, closer to the drawer's
  - GitHub's colours are no longer written in `code-editor.module.css`. They are read from the theme like the others. Two CSS variables pick the light or dark one, not `light-dark()`, which Safari 16.4 and Chrome 111 don't have though Next.js supports them
  - Highlighted lines are not kept per theme. Colouring again takes about 5 ms, or 150 ms for 2,400 lines
  - Until a theme's file has loaded, the code keeps the last theme's colours, or the text colour when there is none. If the file fails, the code has no colours
