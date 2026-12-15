import { VaultError } from '@/lib/errors'
import { searchItems } from '@/lib/search'
import type { SearchResponse } from '@/types/search'

const HEADERS = { 'Cache-Control': 'no-store' }

const answer = (body: SearchResponse, status = 200): Response =>
  Response.json(body, { status, headers: HEADERS })

// A route, as a fetch can be cancelled when the next letter is typed
export const GET = async (request: Request): Promise<Response> => {
  const query = new URL(request.url).searchParams.get('q') ?? ''

  try {
    return answer({ results: await searchItems(query) })
  } catch (error) {
    // Written for the user, with no path in it
    if (error instanceof VaultError) {
      return answer({ error: error.message }, 503)
    }

    console.error('[devvault] search failed', error)
    return answer({ error: 'Search failed.' }, 500)
  }
}
