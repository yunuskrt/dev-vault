import { z } from 'zod'

import { descriptionSchema } from '@/lib/item-input'
import { ITEM_LIMITS, LIMIT_MESSAGES } from '@/lib/item-limits'
import type {
  CollectionFormCheck,
  CollectionFormErrors,
  CollectionFormField,
  CollectionFormValues,
} from '@/types/collection-form'

// Shared by the actions and the dialog, so both refuse the same input

export const collectionNameSchema = z
  .string()
  .trim()
  .min(1, 'A name is required.')
  .max(ITEM_LIMITS.title, LIMIT_MESSAGES.name)

export const collectionFieldsSchema = z.object({
  name: collectionNameSchema,
  description: descriptionSchema,
})

const FIELDS: readonly CollectionFormField[] = ['name', 'description']

export const emptyCollectionForm = (): CollectionFormValues => ({
  name: '',
  description: '',
})

export const checkCollectionForm = (
  values: CollectionFormValues,
): CollectionFormCheck => {
  const parsed = collectionFieldsSchema.safeParse(values)
  if (parsed.success) {
    const { name, description = '' } = parsed.data
    return { success: true, data: { name, description } }
  }

  const errors: CollectionFormErrors = {}
  for (const issue of parsed.error.issues) {
    const field = FIELDS.find((name) => name === issue.path[0])
    if (field && !errors[field]) errors[field] = issue.message
  }
  return { success: false, errors }
}

// In the order of the form, so the focus goes to the first one
export const firstCollectionError = (
  errors: CollectionFormErrors,
): CollectionFormField | undefined => FIELDS.find((field) => errors[field])
