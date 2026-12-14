// The small build: this is loaded in the browser with every page
import * as z from 'zod/mini'

import {
  DEFAULT_EDITOR_THEME,
  EDITOR_THEME_IDS,
} from '@/lib/code-editor/themes'
import type { EditorSettings, TabSize } from '@/types/editor-settings'

export const MIN_FONT_SIZE = 12
export const MAX_FONT_SIZE = 20

export const TAB_SIZES = [2, 4, 8] as const satisfies readonly TabSize[]

export const DEFAULT_EDITOR_SETTINGS: Readonly<EditorSettings> = {
  fontSize: 14,
  tabSize: 2,
  wrapsLines: false,
  theme: DEFAULT_EDITOR_THEME,
}

// Each field falls back alone, so one wrong value keeps the others
const settingsSchema: z.ZodMiniType<EditorSettings> = z.object({
  fontSize: z.catch(
    z.int().check(z.minimum(MIN_FONT_SIZE), z.maximum(MAX_FONT_SIZE)),
    DEFAULT_EDITOR_SETTINGS.fontSize,
  ),
  tabSize: z.catch(z.literal(TAB_SIZES), DEFAULT_EDITOR_SETTINGS.tabSize),
  wrapsLines: z.catch(z.boolean(), DEFAULT_EDITOR_SETTINGS.wrapsLines),
  theme: z.catch(z.enum(EDITOR_THEME_IDS), DEFAULT_EDITOR_SETTINGS.theme),
})

// Takes what the browser has stored, which anyone can edit by hand
export const parseEditorSettings = (stored: string | null): EditorSettings => {
  try {
    const parsed = settingsSchema.safeParse(JSON.parse(stored ?? 'null'))
    return parsed.success ? parsed.data : DEFAULT_EDITOR_SETTINGS
  } catch {
    return DEFAULT_EDITOR_SETTINGS
  }
}

// Follows the browser's own text size, as the rest of the app does
export const toFontSize = (pixels: number): string => `${pixels / 16}rem`
