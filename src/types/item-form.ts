import type { ItemTypeId } from '@/types/vault'

// Images and files come with an upload, in phase 21
export type FormItemType = Extract<
  ItemTypeId,
  'snippet' | 'prompt' | 'note' | 'command' | 'url'
>

// Strings, as typed. A field the type doesn't have stays empty
export type ItemFormValues = {
  type: FormItemType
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

// What `createItem` takes, with only the fields of the type
export type ItemFormInput = {
  type: FormItemType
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
