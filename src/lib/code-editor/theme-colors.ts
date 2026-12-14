import type { ThemeRegistrationAny } from 'shiki/core'
import { EDITOR_THEMES } from '@/lib/code-editor/themes'
import type { EditorThemeId } from '@/types/editor-settings'

// What each part of the code is called in a theme, best name first
const ROLE_SCOPES = {
  comment: ['comment'],
  keyword: ['keyword.control', 'keyword'],
  definition: ['storage.type.function', 'storage.type', 'storage', 'keyword'],
  operator: ['keyword.operator', 'keyword'],
  string: ['string.quoted', 'string'],
  regexp: ['string.regexp', 'string'],
  escape: ['constant.character.escape', 'constant.character', 'constant'],
  number: ['constant.numeric', 'constant'],
  constant: ['constant.language.boolean', 'constant.language', 'constant'],
  self: ['variable.language.this', 'variable.language', 'constant.language'],
  function: ['entity.name.function', 'entity.name'],
  builtin: ['support.function', 'entity.name.function'],
  type: ['entity.name.type.class', 'entity.name.type', 'entity.name'],
  tag: ['entity.name.tag'],
  attribute: ['entity.other.attribute-name', 'entity.name'],
  property: ['variable.other.property', 'variable.other', 'variable'],
  variable: ['variable.other.readwrite', 'variable.other', 'variable'],
  punctuation: ['punctuation.separator', 'punctuation'],
  bracket: ['meta.brace.round', 'punctuation.definition.block', 'punctuation'],
  meta: ['entity.name.function.decorator', 'entity.name.function'],
  heading: ['markup.heading', 'entity.name.section'],
  inserted: ['markup.inserted'],
  changed: ['markup.changed'],
  invalid: ['markup.deleted', 'invalid.illegal', 'invalid'],
} as const satisfies Record<string, readonly string[]>

export type CodeRole = keyof typeof ROLE_SCOPES

export const CODE_ROLES = Object.keys(ROLE_SCOPES) as CodeRole[]

type Mode = 'light' | 'dark'

export type ThemeColors = Readonly<Record<`--code-${string}`, string>>

const variable = (mode: Mode, role: CodeRole | 'text'): `--code-${string}` =>
  `--code-${mode}-${role}`

// Without a theme the code has the colour of the text around it
const modeColor = (mode: Mode, role: CodeRole | 'text'): string =>
  `var(--code-in-${mode}, var(${variable(mode, role)}, var(--foreground)))`

// The CSS module leaves one of the two empty. light-dark() is too new
export const codeColor = (role: CodeRole | 'text'): string =>
  `${modeColor('light', role)} ${modeColor('dark', role)}`

type ScopeColor = { scope: string; color: string }

const scopeColors = (theme: ThemeRegistrationAny): ScopeColor[] =>
  (theme.tokenColors ?? theme.settings ?? []).flatMap(({ scope, settings }) => {
    const color = settings?.foreground
    if (!color || !scope) return []

    const scopes = typeof scope === 'string' ? scope.split(',') : scope
    return scopes.map((name) => ({ scope: name.trim(), color }))
  })

// The longest wins, then the last. One with a space never matches
const findColor = (
  colors: readonly ScopeColor[],
  name: string,
): string | null => {
  let best: ScopeColor | null = null

  for (const entry of colors) {
    const isMatch = name === entry.scope || name.startsWith(`${entry.scope}.`)
    if (isMatch && (!best || entry.scope.length >= best.scope.length)) {
      best = entry
    }
  }

  return best?.color ?? null
}

// A role the theme leaves out isn't here, so it gets the text colour
export const toRoleColors = (
  theme: ThemeRegistrationAny,
): Partial<Record<CodeRole | 'text', string>> => {
  const colors = scopeColors(theme)
  const text = theme.colors?.['editor.foreground']

  const roles = CODE_ROLES.map((role) => [
    role,
    ROLE_SCOPES[role]
      .map((name) => findColor(colors, name))
      .find((color) => color !== null) ?? text,
  ])

  return Object.fromEntries(
    [...roles, ['text', text]].filter(([, color]) => color !== undefined),
  )
}

const toVariables = (mode: Mode, theme: ThemeRegistrationAny): ThemeColors =>
  Object.fromEntries(
    Object.entries(toRoleColors(theme)).map(([role, color]) => [
      variable(mode, role as CodeRole | 'text'),
      color,
    ]),
  )

// From the same files as the drawer's colours, loaded when first used
export const loadThemeColors = async (
  id: EditorThemeId,
): Promise<ThemeColors> => {
  const { bundledThemes } = await import('shiki/themes')
  const { light, dark } = EDITOR_THEMES[id]
  const [lightTheme, darkTheme] = await Promise.all([
    bundledThemes[light](),
    bundledThemes[dark](),
  ])

  return {
    ...toVariables('light', lightTheme.default),
    ...toVariables('dark', darkTheme.default),
  }
}
