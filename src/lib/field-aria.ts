export const fieldMessageId = (id: string): string => `${id}-message`

// Ties a control to the message under it, which a screen reader then reads
export const fieldAria = (
  id: string,
  error?: string,
  hint?: string,
): { 'aria-invalid'?: true; 'aria-describedby'?: string } => ({
  ...(error ? { 'aria-invalid': true } : {}),
  ...(error || hint ? { 'aria-describedby': fieldMessageId(id) } : {}),
})
