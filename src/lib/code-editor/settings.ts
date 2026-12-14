import { EditorState, type Extension } from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import { toFontSize } from '@/lib/editor-settings'
import type { EditorSettings } from '@/types/editor-settings'

export const settingsExtension = ({
  fontSize,
  tabSize,
  wrapsLines,
}: EditorSettings): Extension => [
  // A theme, as the editor then measures its lines again
  EditorView.theme({ '&': { fontSize: toFontSize(fontSize) } }),
  EditorState.tabSize.of(tabSize),
  wrapsLines ? EditorView.lineWrapping : [],
]
