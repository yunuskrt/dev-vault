import type { FieldAria } from '@/lib/field-aria'
import type { ItemTypeId } from '@/types/vault'

// Their content is a file, which goes to the upload route
export type UploadItemType = Extract<ItemTypeId, 'image' | 'file'>

// Strings, as typed. A field the type doesn't have stays empty
export type ItemFormValues = {
  type: ItemTypeId
  title: string
  description: string
  language: string
  content: string
  url: string
  // Separated by commas
  tags: string
  // Chosen from a list, so never refused. Ids no collection has stay
  collectionIds: string[]
}

// The fields typed as text, each with its own check
export type ItemFormField = Exclude<
  keyof ItemFormValues,
  'type' | 'collectionIds'
>

// The file isn't in the values: those hold text only
export type ItemErrorField = ItemFormField | 'file'

export type ItemFormErrors = Partial<Record<ItemErrorField, string>>

// The values as they are sent: trimmed, and the tags as a list
export type ItemFormData = {
  title: string
  description: string
  language: string
  content: string
  url: string
  tags: string[]
}

// What `createItem` takes, with only the fields of the type
export type ItemFormInput = {
  type: ItemTypeId
  title: string
  description?: string
  language?: string
  content?: string
  url?: string
  tags: string[]
  collectionIds?: string[]
}

export type ItemFormCheck =
  | { success: true; data: ItemFormInput }
  | { success: false; errors: ItemFormErrors }

// What `updateItem` takes: only the fields that changed
export type ItemFormPatch = Partial<ItemFormData> & {
  collectionIds?: string[]
}

export type ItemEditCheck =
  | { success: true; patch: ItemFormPatch }
  | { success: false; errors: ItemFormErrors }

// The code editor and the plain text box that stands in for it
export type CodeFieldProps = {
  id: string
  // Read out for the editor, which a `<label>` can't name
  label: string
  value: string
  language: string
  isReadOnly: boolean
  // From `fieldAria`, so messages under the field belong to it
  aria: FieldAria
  onChange: (value: string) => void
}
