// For an action that never got an answer, so the server sent no reason
export const UNREACHABLE_MESSAGE =
  'Could not reach DevVault. Check that it is still running.'

// Under the code editor, where Tab doesn't move on
export const CODE_EDITOR_HINT = 'Tab indents. To move on, press Esc, then Tab.'

// The server refuses with this, and the drawer offers Save anyway
export const ITEM_CHANGED_MESSAGE =
  'This item changed since you opened it. Saving replaces those changes.'

// Shown by the server, and by the browser when it knows there's no key
export const AI_NO_KEY_MESSAGE =
  "AI isn't set up. Add OPENAI_API_KEY to .env.local and restart DevVault."
