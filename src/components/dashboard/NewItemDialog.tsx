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
import { useBlockFileDrop } from '@/hooks/useBlockFileDrop'
import { useItemCreate } from '@/hooks/useItemCreate'
import { useLeaveWarning } from '@/hooks/useLeaveWarning'
import { isUploadType } from '@/lib/item-form'
import type { ItemTypeId } from '@/types/vault'
import DiscardDialog from '@/components/dashboard/DiscardDialog'
import FileField from '@/components/dashboard/item-form/FileField'
import ItemForm from '@/components/dashboard/item-form/ItemForm'
import UploadProgress from '@/components/dashboard/new-item-dialog/UploadProgress'

type Props = {
  // Read once: the shell gives each opening a new key
  initialType: ItemTypeId
  open: boolean
  onClose: () => void
  returnFocus: () => void
}

const NewItemDialog = ({ initialType, open, onClose, returnFocus }: Props) => {
  const idPrefix = useId()
  const [isDiscardOpen, setIsDiscardOpen] = useState(false)
  const form = useItemCreate({ idPrefix, initialType, onDone: onClose })
  const { values, file, isSaving, percent } = form
  const isSending = percent !== null && percent < 100

  useLeaveWarning(open && form.hasInput)
  useBlockFileDrop(open)

  const requestClose = () => {
    if (isSaving) return
    if (form.hasInput) setIsDiscardOpen(true)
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
          className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 p-0 sm:max-w-160"
          onOpenAutoFocus={(event) => {
            event.preventDefault()
            form.focusField(isUploadType(values.type) ? 'file' : 'title')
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
            <DialogTitle>New item</DialogTitle>
          </DialogHeader>

          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            <ItemForm
              idPrefix={idPrefix}
              values={values}
              errors={form.errors}
              canChangeType
              fileField={
                isUploadType(values.type) && (
                  <FileField
                    id={`${idPrefix}-file`}
                    type={values.type}
                    file={file}
                    error={form.errors.file}
                    isDisabled={isSaving}
                    onChange={form.changeFile}
                    onError={form.refuseFile}
                  />
                )
              }
              isDisabled={isSaving}
              onChange={form.change}
            />
          </div>

          {form.error && (
            <p
              role="alert"
              className="shrink-0 border-t border-border px-4 py-3 text-sm wrap-anywhere text-destructive"
            >
              {form.error}
            </p>
          )}

          {file && percent !== null && (
            <UploadProgress fileName={file.name} percent={percent} />
          )}

          <DialogFooter className="m-0 shrink-0">
            {isSending ? (
              <Button variant="outline" onClick={form.cancelUpload}>
                Cancel upload
              </Button>
            ) : (
              <Button
                variant="outline"
                disabled={isSaving}
                onClick={requestClose}
              >
                Cancel
              </Button>
            )}
            <Button disabled={isSaving} onClick={form.save}>
              {isSaving && <Loader2 className="animate-spin" />}
              {isSending ? 'Uploading…' : isSaving ? 'Saving…' : 'Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <DiscardDialog
        title="Discard this item?"
        open={isDiscardOpen}
        onOpenChange={setIsDiscardOpen}
        onDiscard={onClose}
      />
    </>
  )
}

export default NewItemDialog
