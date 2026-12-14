import type { FieldAria } from '@/lib/field-aria'
import type { ItemTypeId } from '@/types/vault'

// Images and files come with an upload, in phase 21
export type FormItemType = Extract<
  ItemTypeId,
  'snippet' | 'prompt' | 'note' | 'command' | 'url'
>

// Strings, as typed. A field the type doesn't have stays empty
export type ItemFormValues = {
  // Any type when editing, as images and files can be edited too
  type: ItemTypeId
  title: string
  description: string
  language: string
  content: string
  url: string
  // Separated by commas
  tags: string
}

export type ItemFormField = Exclude<keyof ItemFormValues, 'type'>

export type ItemFormErrors = Partial<Record<ItemFormField, string>>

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
}

export type ItemFormCheck =
  | { success: true; data: ItemFormInput }
  | { success: false; errors: ItemFormErrors }

// What `updateItem` takes: only the fields that changed
export type ItemFormPatch = Partial<ItemFormData>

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
