import { type ESLint, Linter } from 'eslint'
import { describe, expect, it } from 'vitest'

import devvault from './short-comments.mjs'

const report = (...lines: string[]): string[] =>
  new Linter()
    .verify(
      lines.join('\n'),
      [
        {
          files: ['**/*.jsx'],
          languageOptions: {
            parserOptions: { ecmaFeatures: { jsx: true } },
          },
          linterOptions: { reportUnusedDisableDirectives: 'off' },
          plugins: { devvault: devvault as ESLint.Plugin },
          rules: { 'devvault/short-comments': 'error' },
        },
      ],
      'file.jsx',
    )
    .map(({ line, messageId, message }) => `${line} ${messageId ?? message}`)

const commentOf = (length: number): string => `// ${'x'.repeat(length - 3)}`

describe('devvault/short-comments', () => {
  it('accepts one short line', () => {
    expect(report('// A rule', 'const a = 1 // after code')).toEqual([])
  })

  it('reports block comments', () => {
    expect(
      report('/** One line */', 'const a = 1', '/*', ' * Two', ' */'),
    ).toEqual(['1 block', '3 block'])
  })

  it('allows 75 characters and reports 76', () => {
    expect(report(commentOf(75))).toEqual([])
    expect(report(commentOf(76))).toEqual(['1 long'])
  })

  it('counts the comment without its indentation', () => {
    expect(report('{', `    ${commentOf(75)}`, '}')).toEqual([])
  })

  it('reports every line after the first one in a stack', () => {
    expect(report('// One', '// Two', '// Three')).toEqual([
      '2 stacked',
      '3 stacked',
    ])
  })

  it('accepts comments with code or an empty line between them', () => {
    expect(
      report('// One', '', '// Two', 'const a = 1 // Three', '// Four'),
    ).toEqual([])
  })

  it('allows a block comment in JSX only when it is one short line', () => {
    expect(
      report(
        'const a = (',
        '  <p>',
        '    {/* Short */}',
        '',
        '    {/* Two',
        '        lines */}',
        '',
        `    {/* ${'x'.repeat(75)} */}`,
        '',
        "    <b title={/* Not a child */ 'x'} />",
        '  </p>',
        ')',
        'const b = {/* An object */}',
      ),
    ).toEqual(['5 block', '8 long', '10 block', '13 block'])
  })

  it('reports a second JSX comment straight after another', () => {
    expect(
      report(
        'const a = (',
        '  <p>',
        '    {/* One */}',
        '    {/* Two */}',
        '    <b />',
        '    {/* Three */}',
        '    <b /> {/* Four */}',
        '  </p>',
        ')',
      ),
    ).toEqual(['4 stacked'])
  })

  it('skips instructions for other tools', () => {
    expect(
      report(
        `// eslint-disable-next-line no-console -- ${'x'.repeat(75)}`,
        `// @ts-expect-error ${'x'.repeat(75)}`,
        '/* prettier-ignore */',
        'const a = 1',
      ),
    ).toEqual([])
  })
})
