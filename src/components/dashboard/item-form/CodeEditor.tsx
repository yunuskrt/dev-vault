'use client'

import React, { useEffect, useRef } from 'react'
import { basicSetup } from 'codemirror'
import {
  closeCompletion,
  completeAnyWord,
  completionStatus,
} from '@codemirror/autocomplete'
import { indentWithTab } from '@codemirror/commands'
import {
  Compartment,
  EditorState,
  Prec,
  type Extension,
} from '@codemirror/state'
import { EditorView, keymap } from '@codemirror/view'
import { useEditorSettings } from '@/hooks/useEditorSettings'
import { useThemeColors } from '@/hooks/useThemeColors'
import { codeHighlighting } from '@/lib/code-editor/highlight-style'
import { indentExtension } from '@/lib/code-editor/indent'
import { findEditorLanguage } from '@/lib/code-editor/languages'
import { settingsExtension } from '@/lib/code-editor/settings'
import { editorTheme } from '@/lib/code-editor/theme'
import { cn } from '@/lib/utils'
import type { CodeFieldProps } from '@/types/item-form'
import styles from './code-editor.module.css'

type Props = CodeFieldProps

const MODIFIER_KEYS = new Set(['Shift', 'Control', 'Alt', 'Meta'])

const readOnlyExtension = (isReadOnly: boolean): Extension =>
  EditorState.readOnly.of(isReadOnly)

type Attributes = {
  id: string
  label: string
  describedBy?: string
  isInvalid: boolean
  isReadOnly: boolean
}

const attributesExtension = (attributes: Attributes): Extension =>
  EditorView.contentAttributes.of({
    id: attributes.id,
    'aria-label': attributes.label,
    'aria-readonly': String(attributes.isReadOnly),
    ...(attributes.describedBy
      ? { 'aria-describedby': attributes.describedBy }
      : {}),
    ...(attributes.isInvalid ? { 'aria-invalid': 'true' } : {}),
  })

// The form saves on Mod-Enter, which here would add a line first
const saveKeymap = Prec.highest(
  keymap.of([{ key: 'Mod-Enter', run: () => true }]),
)

const CodeEditor = ({
  id,
  label,
  value,
  language,
  isReadOnly,
  aria,
  onChange,
}: Props) => {
  const { settings } = useEditorSettings()
  const { tabSize } = settings
  const colors = useThemeColors(settings.theme)
  const describedBy = aria['aria-describedby']
  const isInvalid = aria['aria-invalid'] === true
  const host = useRef<HTMLDivElement>(null)
  const view = useRef<EditorView | null>(null)
  // The text React last heard of, so its own echo isn't set back
  const emitted = useRef(value)
  const handleChange = useRef(onChange)
  const initial = useRef({
    value,
    id,
    label,
    describedBy,
    isInvalid,
    isReadOnly,
    settings,
  })
  const parts = useRef({
    language: new Compartment(),
    readOnly: new Compartment(),
    attributes: new Compartment(),
    settings: new Compartment(),
    indent: new Compartment(),
  })

  useEffect(() => {
    handleChange.current = onChange
  })

  useEffect(() => {
    const { language, readOnly, attributes, settings, indent } = parts.current
    const start = initial.current

    const editor = new EditorView({
      parent: host.current ?? undefined,
      state: EditorState.create({
        doc: start.value,
        extensions: [
          saveKeymap,
          basicSetup,
          keymap.of([indentWithTab]),
          codeHighlighting,
          editorTheme,
          // Words in the text, next to what the language suggests
          EditorState.languageData.of(() => [
            { autocomplete: completeAnyWord },
          ]),
          language.of([]),
          readOnly.of(readOnlyExtension(start.isReadOnly)),
          attributes.of(attributesExtension(start)),
          settings.of(settingsExtension(start.settings)),
          indent.of([]),
          EditorView.updateListener.of((update) => {
            if (!update.docChanged) return
            emitted.current = update.state.doc.toString()
            handleChange.current(emitted.current)
          }),
        ],
      }),
    })

    view.current = editor
    return () => {
      editor.destroy()
      view.current = null
    }
  }, [])

  // Only a change from outside, such as a new type, replaces the text
  useEffect(() => {
    const editor = view.current
    if (!editor || value === emitted.current) return

    emitted.current = value
    editor.dispatch({
      changes: { from: 0, to: editor.state.doc.length, insert: value },
    })
  }, [value])

  useEffect(() => {
    const editor = view.current
    if (!editor) return

    let isCurrent = true
    const apply = (extension: Extension) => {
      if (isCurrent) {
        editor.dispatch({
          effects: parts.current.language.reconfigure(extension),
        })
      }
    }

    const description = findEditorLanguage(language)
    if (!description) apply([])
    else
      description
        .load()
        .then(apply)
        // Without colours the code can still be edited
        .catch(() => apply([]))

    return () => {
      isCurrent = false
    }
  }, [language])

  useEffect(() => {
    view.current?.dispatch({
      effects: parts.current.settings.reconfigure(settingsExtension(settings)),
    })
  }, [settings])

  useEffect(() => {
    view.current?.dispatch({
      effects: parts.current.indent.reconfigure(
        indentExtension(language, tabSize),
      ),
    })
  }, [language, tabSize])

  useEffect(() => {
    view.current?.dispatch({
      effects: [
        parts.current.readOnly.reconfigure(readOnlyExtension(isReadOnly)),
        parts.current.attributes.reconfigure(
          attributesExtension({
            id,
            label,
            describedBy,
            isInvalid,
            isReadOnly,
          }),
        ),
      ],
    })
  }, [id, label, describedBy, isInvalid, isReadOnly])

  // Why: context/docs/code-notes.md § Escape in the code editor
  useEffect(() => {
    let isArmed = false

    const isInEditor = (target: EventTarget | null) =>
      target instanceof Node && !!view.current?.contentDOM.contains(target)

    const disarm = () => {
      if (!isArmed) return
      isArmed = false
      view.current?.setTabFocusMode(false)
    }

    const onFocusOut = (event: FocusEvent) => {
      if (isInEditor(event.target)) disarm()
    }

    const onKeyDown = (event: KeyboardEvent) => {
      const editor = view.current
      if (!editor || !isInEditor(event.target)) return

      if (event.key !== 'Escape' || event.isComposing) {
        if (event.key !== 'Tab' && !MODIFIER_KEYS.has(event.key)) disarm()
        return
      }

      if (completionStatus(editor.state) === 'active') {
        closeCompletion(editor)
      } else if (!isArmed) {
        isArmed = true
        editor.setTabFocusMode(true)
      } else {
        return
      }

      event.preventDefault()
      event.stopPropagation()
    }

    window.addEventListener('keydown', onKeyDown, { capture: true })
    window.addEventListener('focusout', onFocusOut, { capture: true })
    return () => {
      window.removeEventListener('keydown', onKeyDown, { capture: true })
      window.removeEventListener('focusout', onFocusOut, { capture: true })
    }
  }, [])

  return (
    <div
      ref={host}
      data-invalid={isInvalid || undefined}
      style={colors}
      className={cn(
        styles.editor,
        'min-w-0 overflow-hidden rounded-lg border border-input bg-transparent transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 data-invalid:border-destructive data-invalid:ring-3 data-invalid:ring-destructive/20 dark:bg-input/30 dark:data-invalid:border-destructive/50 dark:data-invalid:ring-destructive/40',
        isReadOnly && 'opacity-50',
      )}
    />
  )
}

export default CodeEditor
