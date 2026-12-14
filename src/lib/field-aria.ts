export const fieldMessageId = (id: string): string => `${id}-message`

// Ties a control to the message under it, which a screen reader then reads
export type FieldAria = {
  'aria-invalid'?: true
  'aria-describedby'?: string
}

export const fieldAria = (
  id: string,
  error?: string,
  hint?: string,
): FieldAria => ({
  ...(error ? { 'aria-invalid': true } : {}),
  ...(error || hint ? { 'aria-describedby': fieldMessageId(id) } : {}),
})
