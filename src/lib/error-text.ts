// Next.js gives an id to errors from the server, and only to those
const isServerError = (error: unknown): boolean =>
  typeof error === 'object' &&
  error !== null &&
  'digest' in error &&
  Boolean(error.digest)

// Never the error's own text, which can hold a path
export const pageErrorMessage = (error: unknown): string =>
  isServerError(error)
    ? 'Something went wrong. The details are in the terminal where DevVault runs.'
    : "Something went wrong. The details are in the browser's console."
