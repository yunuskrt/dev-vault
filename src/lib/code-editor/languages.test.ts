import { describe, expect, it } from 'vitest'

import {
  findEditorLanguage,
  isPlainInEditor,
} from '@/lib/code-editor/languages'
import { LANGUAGES } from '@/lib/languages'

describe('findEditorLanguage', () => {
  it('finds every language in our list, or names it as plain text', () => {
    for (const { value } of LANGUAGES) {
      const found = findEditorLanguage(value)
      expect(found === null, value).toBe(isPlainInEditor(value))
    }
  })

  it('finds a language a hand-written file names by its alias', () => {
    expect(findEditorLanguage('ts')?.name).toBe('TypeScript')
    expect(findEditorLanguage('sh')?.name).toBe('Shell')
    expect(findEditorLanguage(' Python ')?.name).toBe('Python')
  })

  it('shows an unknown language without colours', () => {
    expect(findEditorLanguage('brainfuck-ish')).toBeNull()
    expect(findEditorLanguage('')).toBeNull()
  })

  it('maps the names that differ from the drawer', () => {
    expect(findEditorLanguage('docker')?.name).toBe('Dockerfile')
    expect(findEditorLanguage('graphql')).toBeNull()
  })
})
