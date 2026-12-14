export type TabSize = 2 | 4 | 8

// Kept in the browser, so they stay on this computer
export type EditorSettings = {
  // In pixels
  fontSize: number
  tabSize: TabSize
  wrapsLines: boolean
}
