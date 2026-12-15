'use client'

import React, { useId, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { useCollectionForm } from '@/hooks/useCollectionForm'
import { useLeaveWarning } from '@/hooks/useLeaveWarning'
import { fieldAria } from '@/lib/field-aria'
import type { CollectionTarget } from '@/types/collection-form'
import DiscardDialog from '@/components/dashboard/DiscardDialog'
import DescriptionField from '@/components/dashboard/item-form/DescriptionField'
import FormField from '@/components/dashboard/item-form/FormField'

type Props = {
  // Null for a new collection
  collection: CollectionTarget | null
  open: boolean
  onClose: () => void
  returnFocus: () => void
}

const CollectionDialog = ({
  collection,
  open,
  onClose,
  returnFocus,
}: Props) => {
  const idPrefix = useId()
  const [isDiscardOpen, setIsDiscardOpen] = useState(false)
  const form = useCollectionForm({ idPrefix, collection, onDone: onClose })
  const { values, errors, isSaving } = form
  const nameId = `${idPrefix}-name`

  useLeaveWarning(open && form.hasChanges)

  const requestClose = () => {
    if (isSaving) return
    if (form.hasChanges) setIsDiscardOpen(true)
    else onClose()
  }

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!next) requestClose()
        }}
      >
        <DialogContent
          aria-describedby={undefined}
          showCloseButton={!isSaving}
          className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 p-0 sm:max-w-120"
          onOpenAutoFocus={(event) => {
            event.preventDefault()
            document.getElementById(nameId)?.focus()
          }}
          onCloseAutoFocus={(event) => {
            // Radix returns the focus only to a `DialogTrigger`
            event.preventDefault()
            returnFocus()
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
              event.preventDefault()
              form.save()
            }
          }}
        >
          <DialogHeader className="shrink-0 border-b border-border p-4 pr-12">
            <DialogTitle>
              {collection ? 'Edit collection' : 'New collection'}
            </DialogTitle>
          </DialogHeader>

          <form
            className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4"
            onSubmit={(event) => {
              event.preventDefault()
              form.save()
            }}
          >
            <FormField id={nameId} label="Name" error={errors.name}>
              <Input
                id={nameId}
                value={values.name}
                readOnly={isSaving}
                onChange={(event) => form.change('name', event.target.value)}
                autoComplete="off"
                className="h-9"
                {...fieldAria(nameId, errors.name)}
              />
            </FormField>
            <DescriptionField
              id={`${idPrefix}-description`}
              value={values.description}
              error={errors.description}
              onChange={(value) => form.change('description', value)}
            />
            {/* Enter in the name saves, as in any one-line form */}
            <button type="submit" hidden />
          </form>

          {form.error && (
            <p
              role="alert"
              className="shrink-0 border-t border-border px-4 py-3 text-sm wrap-anywhere text-destructive"
            >
              {form.error}
            </p>
          )}

          <DialogFooter className="m-0 shrink-0">
            <Button
              variant="outline"
              disabled={isSaving}
              onClick={requestClose}
            >
              Cancel
            </Button>
            <Button disabled={isSaving} onClick={form.save}>
              {isSaving && <Loader2 className="animate-spin" />}
              {isSaving ? 'Saving…' : collection ? 'Save' : 'Create'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <DiscardDialog
        title={
          collection ? 'Discard your changes?' : 'Discard this collection?'
        }
        open={isDiscardOpen}
        onOpenChange={setIsDiscardOpen}
        onDiscard={onClose}
      />
    </>
  )
}

export default CollectionDialog
