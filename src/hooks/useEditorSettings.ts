'use client'

import { useSyncExternalStore } from 'react'
import {
  DEFAULT_EDITOR_SETTINGS,
  parseEditorSettings,
} from '@/lib/editor-settings'
import type { EditorSettings } from '@/types/editor-settings'

const STORAGE_KEY = 'devvault.editor-settings'

type EditorSettingsState = {
  settings: EditorSettings
  // False when the browser refuses to store them
  isStored: boolean
}

const INITIAL_STATE: EditorSettingsState = {
  settings: DEFAULT_EDITOR_SETTINGS,
  isStored: true,
}

let state = INITIAL_STATE
// The stored text that `state` was made from. Undefined reads it again
let storedText: string | null | undefined = null

const listeners = new Set<() => void>()

const notify = (): void => listeners.forEach((listener) => listener())

// The same object until something changes, as React compares it
const readState = (): EditorSettingsState => {
  // Refused before, so what the user chose is only here
  if (!state.isStored) return state

  try {
    const text = window.localStorage.getItem(STORAGE_KEY)
    if (text !== storedText) {
      storedText = text
      state = { settings: parseEditorSettings(text), isStored: true }
    }
  } catch {
    state = { ...state, isStored: false }
  }

  return state
}

// Sent by the browser only when another tab has changed the storage
const onStorage = (event: StorageEvent): void => {
  // No key means that the whole storage was cleared
  if (event.key !== null && event.key !== STORAGE_KEY) return

  storedText = undefined
  state = { ...state, isStored: true }
  notify()
}

const subscribe = (listener: () => void): (() => void) => {
  if (listeners.size === 0) window.addEventListener('storage', onStorage)
  listeners.add(listener)

  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) window.removeEventListener('storage', onStorage)
  }
}

export const changeEditorSettings = (change: Partial<EditorSettings>): void => {
  const settings = { ...readState().settings, ...change }
  const text = JSON.stringify(settings)

  try {
    window.localStorage.setItem(STORAGE_KEY, text)
    storedText = text
    state = { settings, isStored: true }
  } catch {
    state = { settings, isStored: false }
  }

  notify()
}

export const resetEditorSettings = (): void =>
  changeEditorSettings(DEFAULT_EDITOR_SETTINGS)

// The server can't know them, so its HTML has the defaults
export const useEditorSettings = (): EditorSettingsState =>
  useSyncExternalStore(subscribe, readState, () => INITIAL_STATE)
