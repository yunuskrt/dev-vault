import { LanguageDescription } from '@codemirror/language'
import { languages } from '@codemirror/language-data'
import { PLAIN_TEXT } from '@/lib/languages'

// Our names are the drawer's. These have another name, or none, here
const EDITOR_NAMES: Readonly<Record<string, string | null>> = {
  [PLAIN_TEXT]: null,
  docker: 'Dockerfile',
  // CodeMirror has no colours for it, though the drawer does
  graphql: null,
}

// Null shows the text without colours
export const findEditorLanguage = (
  name: string,
): LanguageDescription | null => {
  const key = name.trim().toLowerCase()
  const editorName = Object.hasOwn(EDITOR_NAMES, key) ? EDITOR_NAMES[key] : key

  return editorName
    ? LanguageDescription.matchLanguageName(languages, editorName, false)
    : null
}

export const isPlainInEditor = (name: string): boolean =>
  Object.hasOwn(EDITOR_NAMES, name) && EDITOR_NAMES[name] === null
