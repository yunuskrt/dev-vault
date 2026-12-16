import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { isLocalRequest } from '@/lib/local-host'

// Security: only this computer. See code-notes.md § Only this computer
export const proxy = (request: NextRequest): NextResponse =>
  isLocalRequest(request.headers)
    ? NextResponse.next()
    : new NextResponse('DevVault only answers on this computer.', {
        status: 403,
      })

export const config = {
  // The upload checks its own host: a proxy cuts a body at 10 MB
  matcher: '/((?!api/items/upload$).*)',
}
