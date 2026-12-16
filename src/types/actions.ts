// Only for an error the browser answers in its own way
export type ActionErrorCode =
  | 'ITEM_CHANGED'
  // Set up: the reason goes under the field it is about
  | 'FOLDER_REFUSED'
  | 'ADDRESS_REFUSED'

export type ActionResult<T> =
  | { success: true; data: T; error?: never; code?: never }
  | { success: false; error: string; code?: ActionErrorCode; data?: never }
