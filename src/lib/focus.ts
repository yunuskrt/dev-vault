export const focusedElement = (): HTMLElement | null =>
  document.activeElement instanceof HTMLElement ? document.activeElement : null

// A form gives each field the id `<prefix>-<name>`
export const focusFormField = (idPrefix: string, name: string): void => {
  document.getElementById(`${idPrefix}-${name}`)?.focus()
}
