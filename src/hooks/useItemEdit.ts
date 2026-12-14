'use client'

import {
  startTransition,
  useEffect,
  useRef,
  useState,
  useTransition,
} from 'react'
import { toast } from 'sonner'
import { updateItem } from '@/actions/vault'
import {
  changedFields,
  checkItemEdit,
  clearChangedErrors,
  firstErrorField,
  itemFormValues,
} from '@/lib/item-form'
import { UNREACHABLE_MESSAGE } from '@/lib/messages'
import type { DashboardItem } from '@/types/dashboard'
import type {
  ItemFormErrors,
  ItemFormPatch,
  ItemFormValues,
} from '@/types/item-form'

// The item as it was when Edit was pressed: a refresh doesn't change it
type EditSession = {
  item: DashboardItem
  initial: ItemFormValues
  values: ItemFormValues
  errors: ItemFormErrors
  error: string | null
  isChangedElsewhere: boolean
}

type Options = {
  // Each field's id is this, a dash and the field's name
  idPrefix: string
  // After a save, or a Save with nothing changed
  onDone: () => void
}

export type ItemEdit = {
  session: EditSession | null
  isDirty: boolean
  isSaving: boolean
  start: (item: DashboardItem) => void
  stop: () => void
  change: (values: ItemFormValues) => void
  save: () => void
  saveAnyway: () => void
  keepEditing: () => void
}

export const useItemEdit = ({ idPrefix, onDone }: Options): ItemEdit => {
  const [session, setSession] = useState<EditSession | null>(null)
  const [isSaving, startSaving] = useTransition()
  const focusBeforeSave = useRef<HTMLElement | null>(null)

  const isDirty =
    session !== null &&
    changedFields(session.initial, session.values).length > 0
  const hasFailed =
    session !== null && (session.error !== null || session.isChangedElsewhere)

  // Disabled while saving, so the field lost the focus. Only now it's back
  useEffect(() => {
    if (isSaving || !hasFailed) return

    focusBeforeSave.current?.focus()
    focusBeforeSave.current = null
  }, [isSaving, hasFailed])

  const focusField = (field: string) => {
    document.getElementById(`${idPrefix}-${field}`)?.focus()
  }

  const update = (patch: Partial<EditSession>) =>
    setSession((current) => current && { ...current, ...patch })

  const send = (current: EditSession, patch: ItemFormPatch, check: boolean) => {
    focusBeforeSave.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null

    startSaving(async () => {
      try {
        const result = await updateItem({
          id: current.item.id,
          ...(check ? { revision: current.item.revision } : {}),
          ...patch,
        })

        // A transition, so the form leaves with the refreshed page
        startTransition(() => {
          if (result.success) {
            toast.success(`Saved "${result.data.title}"`)
            setSession(null)
            onDone()
          } else if (result.code === 'ITEM_CHANGED') {
            update({ isChangedElsewhere: true })
          } else {
            update({ error: result.error })
          }
        })
      } catch {
        startTransition(() => update({ error: UNREACHABLE_MESSAGE }))
      }
    })
  }

  const submit = (check: boolean) => {
    if (!session || isSaving) return

    const result = checkItemEdit(session.initial, session.values)
    update({ error: null, isChangedElsewhere: false })

    if (!result.success) {
      update({ errors: result.errors })
      const field = firstErrorField(session.values.type, result.errors)
      if (field) focusField(field)
      return
    }

    if (Object.keys(result.patch).length === 0) {
      setSession(null)
      onDone()
      return
    }

    update({ errors: {} })
    send(session, result.patch, check)
  }

  return {
    session,
    isDirty,
    isSaving,
    start: (item) => {
      const initial = itemFormValues(item)
      setSession({
        item,
        initial,
        values: initial,
        errors: {},
        error: null,
        isChangedElsewhere: false,
      })
    },
    stop: () => setSession(null),
    change: (values) =>
      setSession(
        (current) =>
          current && {
            ...current,
            values,
            errors: clearChangedErrors(current.errors, current.values, values),
          },
      ),
    save: () => submit(true),
    // Without the hash, so the save replaces what changed elsewhere
    saveAnyway: () => submit(false),
    keepEditing: () => {
      update({ isChangedElsewhere: false })
      focusField('title')
    },
  }
}
