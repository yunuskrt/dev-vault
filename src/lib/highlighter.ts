import type { HighlighterCore } from 'shiki/core'
import type { BundledTheme } from 'shiki/themes'
import { DEFAULT_EDITOR_THEME, EDITOR_THEMES } from '@/lib/code-editor/themes'
import type { EditorThemeId } from '@/types/editor-settings'

// Shiki is large, so it's loaded on first use and never with the page

export type CodeToken = {
  text: string
  // CSS variables, one for each theme
  style?: Record<string, string>
}

export type CodeLine = CodeToken[]

// About 2,500 lines. Colouring more would block the page for seconds
export const MAX_HIGHLIGHT_LENGTH = 200_000

let highlighter: Promise<HighlighterCore> | undefined

const createHighlighter = async (): Promise<HighlighterCore> => {
  const [core, engine] = await Promise.all([
    import('shiki/core'),
    import('shiki/engine/javascript'),
  ])

  return core.createHighlighterCore({
    themes: [],
    langs: [],
    engine: engine.createJavaScriptRegexEngine(),
  })
}

const getHighlighter = (): Promise<HighlighterCore> => {
  highlighter ??= createHighlighter().catch((error: unknown) => {
    // Not kept after a failed download, so the next item tries again
    highlighter = undefined
    throw error
  })

  return highlighter
}

// Only the themes that were chosen are ever downloaded
const loadThemes = async (
  shiki: HighlighterCore,
  names: readonly BundledTheme[],
): Promise<void> => {
  const { bundledThemes } = await import('shiki/themes')
  const loaded = new Set(shiki.getLoadedThemes())
  const missing = names.filter((name) => !loaded.has(name))

  await shiki.loadTheme(...missing.map((name) => bundledThemes[name]))
}

// Null for plain text: code that's too long, or an unknown language
export const highlightCode = async (
  code: string,
  language: string,
  theme: EditorThemeId = DEFAULT_EDITOR_THEME,
): Promise<CodeLine[] | null> => {
  if (code.length > MAX_HIGHLIGHT_LENGTH) return null

  const { bundledLanguages } = await import('shiki/langs')
  const name = language.toLowerCase()

  if (!Object.hasOwn(bundledLanguages, name)) return null

  const shiki = await getHighlighter()
  await shiki.loadLanguage(
    bundledLanguages[name as keyof typeof bundledLanguages],
  )

  const { light, dark } = EDITOR_THEMES[theme]
  await loadThemes(shiki, [light, dark])

  const { tokens } = shiki.codeToTokens(code, {
    lang: name,
    themes: { light, dark },
    defaultColor: false,
  })

  return tokens.map((line) =>
    line.map(({ content, htmlStyle }) => ({ text: content, style: htmlStyle })),
  )
}
