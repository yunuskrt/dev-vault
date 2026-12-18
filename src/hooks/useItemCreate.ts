'use client'

import {
  startTransition,
  useEffect,
  useRef,
  useState,
  useTransition,
} from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { createItem } from '@/actions/vault'
import {
  cardLinkSelector,
  itemHref,
  openItem,
  pushItem,
} from '@/hooks/useItemParam'
import { callAction } from '@/lib/call-action'
import { focusedElement, focusFormField } from '@/lib/focus'
import {
  checkFile,
  checkFileSize,
  checkItemForm,
  clearChangedErrors,
  emptyItemForm,
  firstErrorField,
  hasItemInput,
  isUploadType,
  refusedFileMessage,
  titleForFile,
} from '@/lib/item-form'
import { UNREACHABLE_MESSAGE } from '@/lib/messages'
import { uploadFile } from '@/lib/upload-file'
import type {
  ItemErrorField,
  ItemFormErrors,
  ItemFormInput,
  ItemFormValues,
} from '@/types/item-form'
import type { Item, ItemTypeId } from '@/types/vault'

type Options = {
  // Each field's id is this, a dash and the field's name
  idPrefix: string
  initialType: ItemTypeId
  initialCollectionIds: string[]
  onDone: () => void
}

export type ItemCreate = {
  values: ItemFormValues
  file: File | null
  errors: ItemFormErrors
  error: string | null
  // Text or a file that closing would lose
  hasInput: boolean
  isSaving: boolean
  // Null unless a file is on its way. 100 means sent, but not saved yet
  percent: number | null
  focusField: (field: ItemErrorField) => void
  change: (values: ItemFormValues) => void
  changeFile: (file: File | null) => void
  refuseFile: (reason: string) => void
  save: () => void
  cancelUpload: () => void
}

export const useItemCreate = ({
  idPrefix,
  initialType,
  initialCollectionIds,
  onDone,
}: Options): ItemCreate => {
  const router = useRouter()
  const [values, setValues] = useState(() =>
    emptyItemForm(initialType, initialCollectionIds),
  )
  const [file, setFile] = useState<File | null>(null)
  const [errors, setErrors] = useState<ItemFormErrors>({})
  const [error, setError] = useState<string | null>(null)
  const [percent, setPercent] = useState<number | null>(null)
  const [isSaving, startSaving] = useTransition()
  const focusBeforeSave = useRef<HTMLElement | null>(null)
  const cancel = useRef<(() => void) | null>(null)
  const wasCancelled = useRef(false)

  // Disabled while saving, so the field lost the focus. Only now it's back
  useEffect(() => {
    if (isSaving) return

    focusBeforeSave.current?.focus()
    focusBeforeSave.current = null
  }, [isSaving])

  // A late cancel may still save it. Not sooner, or Save looks busy
  useEffect(() => {
    if (isSaving || !wasCancelled.current) return

    wasCancelled.current = false
    router.refresh()
  }, [isSaving, router])

  const focusField = (field: ItemErrorField) => {
    focusFormField(idPrefix, field)
  }

  const update = (
    next: ItemFormValues,
    nextFile: File | null,
    fileError?: string,
  ) => {
    setValues(next)
    setFile(nextFile)
    setErrors((current) => ({
      ...clearChangedErrors(current, values, next),
      file: fileError,
    }))
  }

  const change = (next: ItemFormValues) => {
    if (next.type === values.type) {
      update(next, file, errors.file)
    } else if (isUploadType(next.type)) {
      // No complaint about a missing file before Save
      update(next, file, file ? checkFile(next.type, file) : undefined)
    } else {
      const title = titleForFile(next.title, file?.name ?? null, null)
      update({ ...next, title }, null)
    }
  }

  const refuseFile = (reason: string, refused: string | null = null) =>
    setErrors((current) => ({
      ...current,
      file: refusedFileMessage(reason, refused, file?.name ?? null),
    }))

  const changeFile = (next: File | null) => {
    if (!isUploadType(values.type)) return

    const refusal = next && checkFileSize(next)
    if (refusal) {
      refuseFile(refusal, next.name)
      return
    }

    const title = titleForFile(
      values.title,
      file?.name ?? null,
      next?.name ?? null,
    )
    const fileError = next ? checkFile(values.type, next) : undefined
    update({ ...values, title }, next, fileError)
  }

  // This page may not list the new item, so Open goes to its type page
  const openCreated = (item: Item) => {
    const typePath = `/items/${item.type}`
    const { pathname, search } = window.location

    if (pathname !== typePath) {
      router.push(`${typePath}${itemHref(item.id)}`)
    } else if (document.querySelector(cardLinkSelector(item.id, search))) {
      openItem(item.id)
    } else {
      // On another page of the list
      pushItem(router, item.id)
    }
  }

  // Null when the upload was cancelled
  const send = (input: ItemFormInput) => {
    if (!file || !isUploadType(input.type)) {
      return callAction(() => createItem(input))
    }

    const upload = uploadFile({ ...input, type: input.type, file }, setPercent)
    cancel.current = upload.cancel
    return upload.result
  }

  const finish = (item: Item) => {
    focusBeforeSave.current = null

    // One transition, so the form leaves with the refreshed page
    startTransition(() => {
      // A Server Action refreshes by itself, an upload doesn't
      if (isUploadType(item.type)) router.refresh()
      onDone()
    })
    toast.success(`Created "${item.title}"`, {
      action: {
        label: 'Open',
        onClick: (event) => {
          // Sonner refocuses the page when the toast goes; now, not later
          event.currentTarget.blur()
          openCreated(item)
        },
      },
    })
  }

  const save = () => {
    if (isSaving) return

    const check = checkItemForm(values, file)
    setError(null)

    if (!check.success) {
      setErrors(check.errors)
      const field = firstErrorField(values.type, check.errors)
      if (field) focusField(field)
      return
    }

    setErrors({})
    setPercent(isUploadType(values.type) ? 0 : null)
    focusBeforeSave.current = focusedElement()

    startSaving(async () => {
      try {
        const result = await send(check.data)

        if (result?.success) {
          finish(result.data)
          return
        }
        wasCancelled.current = !result
        setError(result?.error ?? null)
      } catch {
        setError(UNREACHABLE_MESSAGE)
      }
      setPercent(null)
    })
  }

  return {
    values,
    file,
    errors,
    error,
    hasInput: hasItemInput(values) || file !== null,
    isSaving,
    percent: isSaving ? percent : null,
    focusField,
    change,
    changeFile,
    refuseFile,
    save,
    cancelUpload: () => cancel.current?.(),
  }
}
