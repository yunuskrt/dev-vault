import { bundledLanguages } from 'shiki/langs'
import { describe, expect, it } from 'vitest'

import { LANGUAGES, PLAIN_TEXT } from '@/lib/languages'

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
