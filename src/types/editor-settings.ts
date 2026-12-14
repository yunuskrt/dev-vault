export type TabSize = 2 | 4 | 8

export type EditorThemeId =
  'github' | 'one' | 'catppuccin' | 'solarized' | 'gruvbox' | 'rose-pine'

// Kept in the browser, so they stay on this computer
export type EditorSettings = {
  // In pixels
  fontSize: number
  tabSize: TabSize
  wrapsLines: boolean
  theme: EditorThemeId
}
