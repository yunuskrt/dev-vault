import fs from 'node:fs/promises'

import { VaultError } from '@/lib/errors'
import { contentTypeFor } from '@/lib/file-types'
import { versionOf } from '@/lib/filesystem/read-write'
import { resolveAssetPath } from '@/lib/vault/assets'
import { resolveVaultPath } from '@/lib/vault/config'

const HEADERS = {
  // Kept by the browser, which asks each time whether the file changed
  'Cache-Control': 'no-cache',
  // Blocks scripts and requests, not an SVG's own styles and pictures
  'Content-Security-Policy':
    "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox",
  'X-Content-Type-Options': 'nosniff',
}

const hasTag = (request: Request, etag: string): boolean =>
  (request.headers.get('if-none-match') ?? '')
    .split(',')
    .some((tag) => tag.trim().replace(/^W\//, '') === etag)

// A route, because an `<img>` can't load a file through a Server Action
export const GET = async (
  request: Request,
  { params }: { params: Promise<{ path: string[] }> },
): Promise<Response> => {
  const { path: segments } = await params

  try {
    const root = await resolveVaultPath()
    const absolute = await resolveAssetPath(root, segments)
    // Before the content, or a change in between would keep the old one
    const version = versionOf(await fs.stat(absolute))
    const headers = { ...HEADERS, ETag: `"${version}"` }

    if (hasTag(request, headers.ETag)) {
      return new Response(null, { status: 304, headers })
    }

    const file = await fs.readFile(absolute)

    return new Response(new Uint8Array(file), {
      headers: {
        ...headers,
        'Content-Type': contentTypeFor(absolute),
        'Content-Length': String(file.byteLength),
      },
    })
  } catch (error) {
    // The same answer for every failure: code-notes.md § Serving assets
    if (!(error instanceof VaultError)) {
      console.error('[devvault] asset request failed')
    }

    return Response.json(
      { error: 'That file is not available.' },
      { status: 404 },
    )
  }
}
