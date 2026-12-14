import type { BundledTheme } from 'shiki/themes'
import type { EditorThemeId } from '@/types/editor-settings'

export type EditorTheme = {
  label: string
  // shiki's names. The app shows the one that fits its mode
  light: BundledTheme
  dark: BundledTheme
}

// Names only, as this comes with every page. shiki has the colours
export const EDITOR_THEMES: Readonly<Record<EditorThemeId, EditorTheme>> = {
  github: { label: 'GitHub', light: 'github-light', dark: 'github-dark' },
  one: { label: 'One', light: 'one-light', dark: 'one-dark-pro' },
  catppuccin: {
    label: 'Catppuccin',
    light: 'catppuccin-latte',
    dark: 'catppuccin-mocha',
  },
  solarized: {
    label: 'Solarized',
    light: 'solarized-light',
    dark: 'solarized-dark',
  },
  gruvbox: {
    label: 'Gruvbox',
    light: 'gruvbox-light-medium',
    dark: 'gruvbox-dark-medium',
  },
  'rose-pine': {
    label: 'Rosé Pine',
    light: 'rose-pine-dawn',
    dark: 'rose-pine',
  },
}

export const EDITOR_THEME_IDS = Object.keys(EDITOR_THEMES) as EditorThemeId[]

export const DEFAULT_EDITOR_THEME: EditorThemeId = 'github'
