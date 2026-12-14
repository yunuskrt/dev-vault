import fs from 'node:fs/promises'

import { VaultError } from '@/lib/errors'
import { contentTypeFor } from '@/lib/file-types'
import { resolveAssetPath } from '@/lib/vault/assets'
import { resolveVaultPath } from '@/lib/vault/config'

// A route, because an `<img>` can't load a file through a Server Action
export const GET = async (
  _request: Request,
  { params }: { params: Promise<{ path: string[] }> },
): Promise<Response> => {
  const { path: segments } = await params

  try {
    const root = await resolveVaultPath()
    const absolute = await resolveAssetPath(root, segments)
    const file = await fs.readFile(absolute)

    return new Response(new Uint8Array(file), {
      headers: {
        'Content-Type': contentTypeFor(absolute),
        'Content-Length': String(file.byteLength),
        // The user can replace the file at any time
        'Cache-Control': 'no-store',
        // Blocks scripts and requests, not an SVG's own styles and pictures
        'Content-Security-Policy':
          "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox",
        'X-Content-Type-Options': 'nosniff',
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
