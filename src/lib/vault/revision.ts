import 'server-only'

import { createHash } from 'node:crypto'

// Only says whether a file changed. It holds no path and no text
export const revisionOf = (text: string): string =>
  createHash('sha256').update(text).digest('base64url').slice(0, 16)
