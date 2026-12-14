// No vault imports: the form in the browser uses this file

// The only images every browser shows. Others can be saved as a file
const IMAGE_TYPES: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
}

const TEXT_TYPES: Record<string, string> = {
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.json': 'application/json',
  '.csv': 'text/csv; charset=utf-8',
}

const OTHER_TYPES: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.zip': 'application/zip',
}

const CONTENT_TYPES = { ...IMAGE_TYPES, ...TEXT_TYPES, ...OTHER_TYPES }

// For the `accept` of a file input
export const IMAGE_ACCEPT = Object.keys(IMAGE_TYPES).join(',')

// In lower case, with the dot. Empty for `.env` and `Makefile`
export const extensionOf = (name: string): string =>
  name
    .match(/[^/]\.[^./]+$/)?.[0]
    .slice(1)
    .toLowerCase() ?? ''

// An unknown type is downloaded, not shown
export const contentTypeFor = (name: string): string =>
  CONTENT_TYPES[extensionOf(name)] ?? 'application/octet-stream'

// By its ending, as that decides later whether the browser shows it
export const isImageFile = (name: string): boolean =>
  extensionOf(name) in IMAGE_TYPES

// Text is found by reading it, but these needn't be read to know
export const isBinaryFile = (name: string): boolean => {
  const extension = extensionOf(name)
  return (
    extension in OTHER_TYPES ||
    // An SVG is an image written as text
    (extension in IMAGE_TYPES && extension !== '.svg')
  )
}

export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024

// Git keeps every version, so a file this large slows the vault for good
export const LARGE_UPLOAD_BYTES = 5 * 1024 * 1024

export const FILE_TOO_LARGE_MESSAGE = 'That file is larger than the 25MB limit.'
