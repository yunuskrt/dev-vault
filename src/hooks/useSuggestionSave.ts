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
import { isItemOpen } from '@/hooks/useItemParam'
import { callAction } from '@/lib/call-action'
import { focusedElement } from '@/lib/focus'
import type { DashboardItem } from '@/types/dashboard'

const CHANGED_MESSAGE =
  'This item changed since you opened it, so nothing was saved. Reload the page to see the change.'

type SuggestionPatch =
  { tags: string[] } | { description: string } | { content: string }

// One save, checked against the revision the drawer shows
export const useSuggestionSave = (item: DashboardItem) => {
  const [isSaving, startSaving] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const focusBeforeSave = useRef<HTMLElement | null>(null)
  const isMounted = useRef(false)

  useEffect(() => {
    isMounted.current = true
    return () => {
      isMounted.current = false
    }
  }, [])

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
        // Not while the drawer slides out, when the part is still there
        const isShown = isMounted.current && isItemOpen(item.id)

        if (result.success) {
          toast.success(`Saved "${result.data.title}"`)
          if (isShown) onSaved()
          return
        }

        const message =
          result.code === 'ITEM_CHANGED' ? CHANGED_MESSAGE : result.error
        if (isShown) setError(message)
        else toast.error(`Could not save "${item.title}". ${message}`)
      })
    })
  }

  return { isSaving, error, save }
}
