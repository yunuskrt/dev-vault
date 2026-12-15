// Never an old answer, which would say yes for a stopped server
export const dynamic = 'force-dynamic'

// Reads nothing, so it answers fast. Only that it answers counts
export const GET = (): Response =>
  new Response(null, {
    status: 204,
    headers: { 'Cache-Control': 'no-store' },
  })
