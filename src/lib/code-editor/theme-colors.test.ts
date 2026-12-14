import { bundledThemes } from 'shiki/themes'
import { describe, expect, it } from 'vitest'

import {
  CODE_ROLES,
  codeColor,
  loadThemeColors,
  toRoleColors,
} from '@/lib/code-editor/theme-colors'
import { EDITOR_THEME_IDS, EDITOR_THEMES } from '@/lib/code-editor/themes'
import { highlightCode } from '@/lib/highlighter'

const SIDES = EDITOR_THEME_IDS.flatMap((id) => [
  [id, 'light'] as const,
  [id, 'dark'] as const,
])

describe('EDITOR_THEMES', () => {
  it.each(SIDES)('%s has a %s theme in shiki', async (id, mode) => {
    const name = EDITOR_THEMES[id][mode]
    expect(Object.hasOwn(bundledThemes, name)).toBe(true)

    const { default: theme } = await bundledThemes[name]()
    expect(theme.type).toBe(mode)
  })
})

describe('codeColor', () => {
  it('has a colour for each mode, and the text colour as a fallback', () => {
    expect(codeColor('tag')).toBe(
      'var(--code-in-light, var(--code-light-tag, var(--foreground))) var(--code-in-dark, var(--code-dark-tag, var(--foreground)))',
    )
  })
})

describe('loadThemeColors', () => {
  it.each(SIDES)('%s gives every role a %s colour', async (id, mode) => {
    const colors = await loadThemeColors(id)

    for (const role of [...CODE_ROLES, 'text']) {
      expect(colors[`--code-${mode}-${role}`], role).toMatch(/^#[\da-f]{6,8}$/i)
    }
  })

  it('names the variables that the editor reads', async () => {
    const colors = await loadThemeColors('github')
    const read = codeColor('comment').match(/--code-(?:light|dark)-[\w-]+/g)

    expect(read).toHaveLength(2)
    for (const name of read ?? []) expect(colors).toHaveProperty(name)
  })

  // The editor finds its colours itself, and shiki finds the drawer's
  it.each(SIDES)('%s matches the drawer in %s', async (id, mode) => {
    const code = `/* note */ async function run() { return fn('text', 42, true) }`
    const lines = await highlightCode(code, 'typescript', id)
    const colors = await loadThemeColors(id)

    const drawer = (text: string) =>
      lines
        ?.flat()
        .find((token) => token.text.includes(text))
        ?.style?.[`--shiki-${mode}`].toLowerCase()

    for (const [text, role] of [
      ['note', 'comment'],
      ['function', 'definition'],
      ['run', 'function'],
      ['return', 'keyword'],
      ['text', 'string'],
      ['42', 'number'],
      ['true', 'constant'],
    ]) {
      expect(colors[`--code-${mode}-${role}`].toLowerCase(), text).toBe(
        drawer(text),
      )
    }
  })
})

describe('toRoleColors', () => {
  const colorsOf = (
    tokenColors: { scope: string | string[]; settings: object }[],
  ) => toRoleColors({ colors: { 'editor.foreground': '#ffffff' }, tokenColors })

  const rule = (scope: string | string[], foreground: string) => ({
    scope,
    settings: { foreground },
  })

  it('takes the longest name that matches', () => {
    const rules = [
      rule('entity.name', '#000002'),
      rule('entity.name.function', '#000001'),
      rule('entity', '#000003'),
    ]
    expect(colorsOf(rules)).toMatchObject({
      function: '#000001',
      tag: '#000002',
      attribute: '#000003',
    })
  })

  it('takes the later one of two equal names', () => {
    expect(
      colorsOf([rule('comment', '#000001'), rule('comment', '#000002')])
        .comment,
    ).toBe('#000002')
  })

  it('reads a list written as one text', () => {
    expect(colorsOf([rule('comment, string', '#000001')])).toMatchObject({
      comment: '#000001',
      string: '#000001',
    })
  })

  it('skips names for code inside something else, and other words', () => {
    expect(
      colorsOf([rule('source comment', '#000001'), rule('com', '#000002')])
        .comment,
    ).toBe('#ffffff')
  })

  it('skips a rule that sets no colour', () => {
    expect(
      colorsOf([
        rule('comment', '#000001'),
        { scope: 'comment', settings: { fontStyle: 'italic' } },
      ]).comment,
    ).toBe('#000001')
  })

  it('leaves everything out for an empty theme', () => {
    expect(toRoleColors({})).toStrictEqual({})
  })
})
