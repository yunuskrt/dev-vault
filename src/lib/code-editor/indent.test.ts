import { getIndentUnit, indentString } from '@codemirror/language'
import { EditorState } from '@codemirror/state'
import { describe, expect, it } from 'vitest'

import {
  defaultIndent,
  findIndent,
  indentExtension,
} from '@/lib/code-editor/indent'

const find = (text: string) => findIndent(text.split('\n'))

describe('findIndent', () => {
  it.each([2, 4, 8])('finds %d spaces', (size) => {
    const unit = ' '.repeat(size)
    const text = `if a:\n${unit}if b:\n${unit}${unit}c()\n${unit}d()\ne()`
    expect(find(text)).toBe(unit)
  })

  it('finds tabs', () => {
    expect(find('func main() {\n\tif a {\n\t\tb()\n\t}\n}')).toBe('\t')
  })

  it.each([
    ['empty', ''],
    ['flat', 'one\ntwo\n\nthree'],
    ['only blank lines', '    \n\t\n'],
    ['a comment with one space', '/*\n * one\n * two\n */'],
  ])('finds nothing in a text that is %s', (_, text) => {
    expect(find(text)).toBeNull()
  })

  it('takes the one that is used most in a mixed text', () => {
    expect(find('a\n\tb\n\tc\nd\n    e')).toBe('\t')
    expect(find('a\n    b\n    c\nd\n\te')).toBe('    ')
    expect(find('a\n  b\nc\n  d\ne\n    f')).toBe('  ')
    expect(find('a\n  b\nc\n    d\ne\n    f')).toBe('    ')
  })

  it('takes the smaller one when two are used equally', () => {
    expect(find('a\n    b\nc\n  d')).toBe('  ')
  })

  it('is not misled by several levels that close at once', () => {
    expect(find('a\n  b\n    c\nd\n  e\n    f\ng')).toBe('  ')
  })

  it('reads a piece that starts inside a block', () => {
    expect(find('        if a:\n            b()')).toBe('    ')
    expect(find('        a\n        b')).toBeNull()
  })

  it('looks past blank lines inside a block', () => {
    expect(find('a:\n\n    b\n\n    c')).toBe('    ')
    expect(find('a:\n    b\n      \n    c')).toBe('    ')
  })

  it('stops after a thousand lines', () => {
    const flat = 'x\n'.repeat(1_000)
    expect(find(`${flat}a\n    b`)).toBeNull()
  })
})

describe('defaultIndent', () => {
  it('uses the rule of the language, then the setting', () => {
    expect(defaultIndent('python', 2)).toBe('    ')
    expect(defaultIndent(' Python ', 8)).toBe('    ')
    expect(defaultIndent('go', 2)).toBe('\t')
    expect(defaultIndent('makefile', 4)).toBe('\t')
    expect(defaultIndent('typescript', 2)).toBe('  ')
    expect(defaultIndent('typescript', 8)).toBe('        ')
  })
})

describe('indentExtension', () => {
  const start = (doc: string, language: string) =>
    EditorState.create({ doc, extensions: indentExtension(language, 2) })

  it('gives the text its own indentation over the rule', () => {
    expect(getIndentUnit(start('a:\n  b', 'python'))).toBe(2)
    expect(getIndentUnit(start('', 'python'))).toBe(4)
    expect(indentString(start('a {\n\tb', 'typescript'), 4)).toBe('\t')
  })

  it('follows code that is pasted later', () => {
    const state = start('', 'typescript')
    const { state: next } = state.update({
      changes: { from: 0, insert: 'a {\n    b\n}' },
    })
    expect(getIndentUnit(state)).toBe(2)
    expect(getIndentUnit(next)).toBe(4)
  })
})
