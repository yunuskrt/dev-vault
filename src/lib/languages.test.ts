import { bundledLanguages } from 'shiki/langs'
import { describe, expect, it } from 'vitest'

import { LANGUAGES, languageForFile, PLAIN_TEXT } from '@/lib/languages'

describe('LANGUAGES', () => {
  it('starts with Plain text', () => {
    expect(LANGUAGES[0]).toEqual({ value: PLAIN_TEXT, label: 'Plain text' })
  })

  it('has no value or label twice', () => {
    const values = LANGUAGES.map((language) => language.value)
    const labels = LANGUAGES.map((language) => language.label)

    expect(new Set(values).size).toBe(values.length)
    expect(new Set(labels).size).toBe(labels.length)
  })

  it('saves names the drawer can colour', () => {
    // The drawer looks each one up as it is written in the file
    const unknown = LANGUAGES.filter(
      ({ value }) =>
        value !== PLAIN_TEXT && !Object.hasOwn(bundledLanguages, value),
    )

    expect(unknown).toEqual([])
  })

  it('saves plain text as a name the drawer shows uncoloured', () => {
    expect(Object.hasOwn(bundledLanguages, PLAIN_TEXT)).toBe(false)
  })
})

describe('languageForFile', () => {
  it.each([
    ['index.ts', 'typescript'],
    ['App.TSX', 'tsx'],
    ['main.test.js', 'javascript'],
    ['run.sh', 'bash'],
    ['notes.md', 'markdown'],
    ['logo.svg', 'xml'],
    ['compose.yml', 'yaml'],
    ['Dockerfile', 'docker'],
    ['dockerfile', 'docker'],
    ['notes.txt', PLAIN_TEXT],
    ['Makefile', PLAIN_TEXT],
    ['.env', PLAIN_TEXT],
    ['a.constructor', PLAIN_TEXT],
    ['', PLAIN_TEXT],
  ])('takes %s for %s', (name, language) => {
    expect(languageForFile(name)).toBe(language)
  })

  it('has an ending for every language in the list', () => {
    const endings =
      'sh c cpp cs css dart diff dockerfile go graphql html java js json jsx kt lua md php ps1 py rb rs scss sql swift toml tsx ts xml yaml'
    const found = endings.split(' ').map((end) => languageForFile(`a.${end}`))

    expect([PLAIN_TEXT, ...found].sort()).toEqual(
      LANGUAGES.map(({ value }) => value).sort(),
    )
  })
})
