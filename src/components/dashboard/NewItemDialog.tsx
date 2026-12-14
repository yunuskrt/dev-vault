'use client'

import React, { useEffect, useId, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { createItem } from '@/actions/vault'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { itemHref, openItem } from '@/hooks/useItemParam'
import { useLeaveWarning } from '@/hooks/useLeaveWarning'
import {
  checkItemForm,
  clearChangedErrors,
  emptyItemForm,
  firstErrorField,
  hasItemText,
} from '@/lib/item-form'
import { UNREACHABLE_MESSAGE } from '@/lib/messages'
import type {
  FormItemType,
  ItemFormErrors,
  ItemFormValues,
} from '@/types/item-form'
import type { Item } from '@/types/vault'
import DiscardDialog from '@/components/dashboard/DiscardDialog'
import ItemForm from '@/components/dashboard/item-form/ItemForm'

type Props = {
  // Read once: the shell gives each opening a new key
  initialType: FormItemType
  open: boolean
  onClose: () => void
  returnFocus: () => void
}

const NewItemDialog = ({ initialType, open, onClose, returnFocus }: Props) => {
  const idPrefix = useId()
  const router = useRouter()
  const [values, setValues] = useState<ItemFormValues>(() =>
    emptyItemForm(initialType),
  )
  const [errors, setErrors] = useState<ItemFormErrors>({})
  const [error, setError] = useState<string | null>(null)
  const [isDiscardOpen, setIsDiscardOpen] = useState(false)
  const [isSaving, startTransition] = useTransition()
  const focusBeforeSave = useRef<HTMLElement | null>(null)

  const hasText = hasItemText(values)
  useLeaveWarning(open && hasText)

  // Disabled while saving, so the field lost the focus. Only now it's back
  useEffect(() => {
    if (isSaving || !error) return

    focusBeforeSave.current?.focus()
    focusBeforeSave.current = null
  }, [isSaving, error])

  const changeValues = (next: ItemFormValues) => {
    setValues(next)
    setErrors((current) => clearChangedErrors(current, values, next))
  }

  const focusField = (field: string) => {
    document.getElementById(`${idPrefix}-${field}`)?.focus()
  }

  const requestClose = () => {
    if (isSaving) return
    if (hasText) setIsDiscardOpen(true)
    else onClose()
  }

  // The page may not list the new item, so Open goes to its type page
  const openCreated = (item: Item) => {
    const typePath = `/items/${item.type}`

    if (window.location.pathname === typePath) openItem(item.id)
    else router.push(`${typePath}${itemHref(item.id)}`)
  }

  const save = () => {
    if (isSaving) return

    const check = checkItemForm(values)
    setError(null)

    if (!check.success) {
      setErrors(check.errors)
      const field = firstErrorField(values.type, check.errors)
      if (field) focusField(field)
      return
    }

    setErrors({})
    focusBeforeSave.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null

    startTransition(async () => {
      try {
        const result = await createItem(check.data)

        if (result.success) {
          const item = result.data
          onClose()
          toast.success(`Created "${item.title}"`, {
            action: { label: 'Open', onClick: () => openCreated(item) },
          })
        } else {
          setError(result.error)
        }
      } catch {
        setError(UNREACHABLE_MESSAGE)
      }
    })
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
            focusField('title')
          }}
          onCloseAutoFocus={(event) => {
            // Radix returns the focus only to a `DialogTrigger`
            event.preventDefault()
            returnFocus()
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
              event.preventDefault()
              save()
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
              errors={errors}
              canChangeType
              isDisabled={isSaving}
              onChange={changeValues}
            />
          </div>

          {error && (
            <p
              role="alert"
              className="shrink-0 border-t border-border px-4 py-3 text-sm wrap-anywhere text-destructive"
            >
              {error}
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
            <Button disabled={isSaving} onClick={save}>
              {isSaving && <Loader2 className="animate-spin" />}
              {isSaving ? 'Saving…' : 'Save'}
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
