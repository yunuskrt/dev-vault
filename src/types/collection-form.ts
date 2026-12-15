export type CollectionFormValues = {
  name: string
  description: string
}

export type CollectionFormField = keyof CollectionFormValues

export type CollectionFormErrors = Partial<Record<CollectionFormField, string>>

export type CollectionFormCheck =
  | { success: true; data: { name: string; description: string } }
  | { success: false; errors: CollectionFormErrors }

// What the dialogs need of a collection: plain data, from a card or a page
export type CollectionTarget = {
  id: string
  name: string
  description?: string
  count: number
}
