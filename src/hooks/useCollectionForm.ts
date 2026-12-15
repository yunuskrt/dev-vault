'use client'

import { startTransition, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { createCollection, updateCollection } from '@/actions/vault'
import { collectionHref } from '@/lib/collection-href'
import {
  checkCollectionForm,
  emptyCollectionForm,
  firstCollectionError,
} from '@/lib/collection-input'
import { UNREACHABLE_MESSAGE } from '@/lib/messages'
import type {
  CollectionFormErrors,
  CollectionFormField,
  CollectionFormValues,
  CollectionTarget,
} from '@/types/collection-form'

type Options = {
  // Each field's id is this, a dash and the field's name
  idPrefix: string
  // Null for a new collection
  collection: CollectionTarget | null
  onDone: () => void
}

export type CollectionForm = {
  values: CollectionFormValues
  errors: CollectionFormErrors
  error: string | null
  // Something that closing would lose
  hasChanges: boolean
  isSaving: boolean
  change: (field: CollectionFormField, value: string) => void
  save: () => void
}

const valuesOf = (collection: CollectionTarget | null): CollectionFormValues =>
  collection
    ? { name: collection.name, description: collection.description ?? '' }
    : emptyCollectionForm()

export const useCollectionForm = ({
  idPrefix,
  collection,
  onDone,
}: Options): CollectionForm => {
  const router = useRouter()
  const [initial] = useState(() => valuesOf(collection))
  const [values, setValues] = useState(initial)
  const [errors, setErrors] = useState<CollectionFormErrors>({})
  const [error, setError] = useState<string | null>(null)
  const [isSaving, startSaving] = useTransition()

  const change = (field: CollectionFormField, value: string) => {
    setValues((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
  }

  const send = (data: CollectionFormValues) =>
    collection
      ? updateCollection({ id: collection.id, ...data })
      : createCollection(data)

  const finish = (id: string, name: string) => {
    if (collection) {
      toast.success(`Saved "${name}"`)
      onDone()
      return
    }

    toast.success(`Created "${name}"`)
    // One transition, so the dialog leaves as the new page comes
    startTransition(() => {
      router.push(collectionHref(id))
      onDone()
    })
  }

  const save = () => {
    if (isSaving) return

    const check = checkCollectionForm(values)
    setError(null)

    if (!check.success) {
      setErrors(check.errors)
      const field = firstCollectionError(check.errors)
      if (field) document.getElementById(`${idPrefix}-${field}`)?.focus()
      return
    }

    setErrors({})
    startSaving(async () => {
      try {
        const result = await send(check.data)
        if (result.success) finish(result.data.id, result.data.name)
        else setError(result.error)
      } catch {
        setError(UNREACHABLE_MESSAGE)
      }
    })
  }

  return {
    values,
    errors,
    error,
    hasChanges:
      values.name !== initial.name ||
      values.description !== initial.description,
    isSaving,
    change,
    save,
  }
}
