// For when the focused element is gone. Otherwise Tab starts at the top
export const focusMain = (): void => {
  document.querySelector('main')?.focus({ preventScroll: true })
}
