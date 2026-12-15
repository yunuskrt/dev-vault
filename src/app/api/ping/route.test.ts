import { describe, expect, it } from 'vitest'

import { dynamic, GET } from '@/app/api/ping/route'

describe('GET /api/ping', () => {
  it('answers without a body', async () => {
    const response = GET()

    expect(response.status).toBe(204)
    expect(await response.text()).toBe('')
  })

  // An old answer would say yes for a stopped server
  it('is never stored, by the browser or by the build', () => {
    expect(GET().headers.get('Cache-Control')).toBe('no-store')
    expect(dynamic).toBe('force-dynamic')
  })
})
