'use client'

import React, { useEffect } from 'react'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ITEM_CHANGED_MESSAGE } from '@/lib/messages'
import type { ItemEdit } from '@/hooks/useItemEdit'
import ItemForm from '@/components/dashboard/item-form/ItemForm'

type Props = {
  idPrefix: string
  edit: ItemEdit
  onCancel: () => void
}

const ItemEditor = ({ idPrefix, edit, onCancel }: Props) => {
  const { session, isSaving } = edit

  useEffect(() => {
    document.getElementById(`${idPrefix}-title`)?.focus()
  }, [idPrefix])

  if (!session) return null

  return (
    <div
      className="flex min-h-0 flex-1 flex-col"
      onKeyDown={(event) => {
        if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
          event.preventDefault()
          edit.save()
        }
      }}
    >
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        <ItemForm
          idPrefix={idPrefix}
          values={session.values}
          errors={session.errors}
          canChangeType={false}
          isDisabled={isSaving}
          onChange={edit.change}
        />
      </div>

      {session.error && (
        <p
          role="alert"
          className="shrink-0 border-t border-border px-4 py-3 text-sm wrap-anywhere text-destructive"
        >
          {session.error}
        </p>
      )}

      {session.isChangedElsewhere && (
        <div
          role="alert"
          className="shrink-0 space-y-3 border-t border-border px-4 py-3"
        >
          <p className="text-sm text-destructive">{ITEM_CHANGED_MESSAGE}</p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="destructive"
              size="sm"
              disabled={isSaving}
              onClick={edit.saveAnyway}
            >
              Save anyway
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={isSaving}
              onClick={edit.keepEditing}
            >
              Keep editing
            </Button>
          </div>
        </div>
      )}

      <div className="flex shrink-0 justify-end gap-2 border-t border-border px-4 py-3">
        <Button variant="outline" disabled={isSaving} onClick={onCancel}>
          Cancel
        </Button>
        <Button disabled={isSaving} onClick={edit.save}>
          {isSaving && <Loader2 className="animate-spin" />}
          {isSaving ? 'Saving…' : 'Save'}
        </Button>
      </div>
    </div>
  )
}

export default ItemEditor
