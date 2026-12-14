import type { HighlighterCore } from 'shiki/core'

// Shiki is large, so it's loaded on first use and never with the page

export type CodeToken = {
  text: string
  // CSS variables, one for each theme
  style?: Record<string, string>
}

export type CodeLine = CodeToken[]

// About 2,500 lines. Colouring more would block the page for seconds
export const MAX_HIGHLIGHT_LENGTH = 200_000

const THEMES = { light: 'github-light', dark: 'github-dark' } as const

let highlighter: Promise<HighlighterCore> | undefined

const createHighlighter = async (): Promise<HighlighterCore> => {
  const [core, engine, { bundledThemes }] = await Promise.all([
    import('shiki/core'),
    import('shiki/engine/javascript'),
    import('shiki/themes'),
  ])

  return core.createHighlighterCore({
    themes: [bundledThemes[THEMES.light], bundledThemes[THEMES.dark]],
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

// Null for plain text: code that's too long, or an unknown language
export const highlightCode = async (
  code: string,
  language: string,
): Promise<CodeLine[] | null> => {
  if (code.length > MAX_HIGHLIGHT_LENGTH) return null

  const { bundledLanguages } = await import('shiki/langs')
  const name = language.toLowerCase()

  if (!Object.hasOwn(bundledLanguages, name)) return null

  const shiki = await getHighlighter()
  await shiki.loadLanguage(
    bundledLanguages[name as keyof typeof bundledLanguages],
  )

  const { tokens } = shiki.codeToTokens(code, {
    lang: name,
    themes: THEMES,
    defaultColor: false,
  })

  return tokens.map((line) =>
    line.map(({ content, htmlStyle }) => ({ text: content, style: htmlStyle })),
  )
}
