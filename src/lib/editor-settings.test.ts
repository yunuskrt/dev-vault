import { describe, expect, it } from 'vitest'

import {
  DEFAULT_EDITOR_SETTINGS,
  parseEditorSettings,
} from '@/lib/editor-settings'

const CHOSEN = { fontSize: 18, tabSize: 4, wrapsLines: true, theme: 'one' }

const parse = (value: unknown) => parseEditorSettings(JSON.stringify(value))

describe('parseEditorSettings', () => {
  it('reads back what was stored', () => {
    expect(parse(CHOSEN)).toEqual(CHOSEN)
  })

  it.each([
    ['nothing', null],
    ['an empty text', ''],
    ['broken JSON', '{"fontSize": 18'],
    ['a list', '[18, 4, true]'],
    ['a number', '18'],
    ['null', 'null'],
  ])('gives the defaults for %s', (_, stored) => {
    expect(parseEditorSettings(stored)).toEqual(DEFAULT_EDITOR_SETTINGS)
  })

  it.each([
    ['fontSize', 11],
    ['fontSize', 21],
    ['fontSize', 14.5],
    ['fontSize', '18'],
    ['tabSize', 3],
    ['tabSize', '4'],
    ['wrapsLines', 'yes'],
    ['wrapsLines', null],
    ['theme', 'removed-later'],
    ['theme', 'constructor'],
    ['theme', 1],
  ] as const)('replaces only %s when it is %j', (field, value) => {
    expect(parse({ ...CHOSEN, [field]: value })).toEqual({
      ...CHOSEN,
      [field]: DEFAULT_EDITOR_SETTINGS[field],
    })
  })

  it('fills in a missing field and drops an unknown one', () => {
    expect(parse({ fontSize: 12, colour: 'red' })).toEqual({
      ...DEFAULT_EDITOR_SETTINGS,
      fontSize: 12,
    })
  })

  it.each([12, 20])('accepts the limit %d', (fontSize) => {
    expect(parse({ ...CHOSEN, fontSize }).fontSize).toBe(fontSize)
  })
})
