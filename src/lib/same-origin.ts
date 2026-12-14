// Server Actions check this by themselves, a route handler doesn't

const OWN_SITES = new Set(['same-origin', 'none'])

// Browsers always say where a request comes from. A terminal says nothing
export const isSameOrigin = (request: Request): boolean => {
  const site = request.headers.get('sec-fetch-site')
  if (site !== null && !OWN_SITES.has(site)) return false

  const origin = request.headers.get('origin')
  if (origin === null) return true

  const host =
    request.headers.get('x-forwarded-host') ?? request.headers.get('host')

  try {
    return new URL(origin).host === host
  } catch {
    // A sandboxed page or a local file sends `null`
    return false
  }
}
