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
import { callAction } from '@/lib/call-action'
import { focusedElement } from '@/lib/focus'
import type { DashboardItem } from '@/types/dashboard'

const CHANGED_MESSAGE =
  'This item changed since you opened it, so nothing was saved. Reload the page to see the change.'

type SuggestionPatch = { tags: string[] } | { description: string }

// One save, checked against the revision the drawer shows
export const useSuggestionSave = (item: DashboardItem) => {
  const [isSaving, startSaving] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const focusBeforeSave = useRef<HTMLElement | null>(null)

  // Disabled while saving, so the button lost the focus. Only now it's back
  useEffect(() => {
    if (isSaving || error === null) return

    focusBeforeSave.current?.focus()
    focusBeforeSave.current = null
  }, [isSaving, error])

  const save = (patch: SuggestionPatch, onSaved: () => void) => {
    if (isSaving) return

    setError(null)
    focusBeforeSave.current = focusedElement()

    startSaving(async () => {
      const result = await callAction(() =>
        updateItem({ id: item.id, revision: item.revision, ...patch }),
      )

      // A transition, so the suggestions leave with the refreshed page
      startTransition(() => {
        if (result.success) {
          toast.success(`Saved "${result.data.title}"`)
          onSaved()
        } else {
          setError(
            result.code === 'ITEM_CHANGED' ? CHANGED_MESSAGE : result.error,
          )
        }
      })
    })
  }

  return { isSaving, error, save }
}
