import { createServer, type RequestListener, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'

import { afterEach, describe, expect, it, vi } from 'vitest'

import { isServerReachable } from '@/lib/server-reachable'

const realFetch = globalThis.fetch
const servers: Server[] = []

// In the browser the address has no host, so the test adds one
const stubFetch = (port: number) => {
  const fetchStub = vi.fn((url: string, init?: RequestInit) =>
    realFetch(`http://127.0.0.1:${port}${url}`, init),
  )
  vi.stubGlobal('fetch', fetchStub)
  return fetchStub
}

const listen = async (answer: RequestListener): Promise<number> => {
  const server = createServer(answer)
  servers.push(server)
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  return (server.address() as AddressInfo).port
}

const close = (server: Server) =>
  new Promise<void>((done) => {
    server.close(() => done())
    server.closeAllConnections()
  })

afterEach(async () => {
  vi.unstubAllGlobals()
  await Promise.all(servers.splice(0).map(close))
})

describe('isServerReachable', () => {
  it('says yes when the server answers, and never asks a cache', async () => {
    const port = await listen((_, response) => response.writeHead(204).end())
    const fetchStub = stubFetch(port)

    expect(await isServerReachable()).toBe(true)
    expect(fetchStub).toHaveBeenCalledExactlyOnceWith('/api/ping', {
      cache: 'no-store',
    })
  })

  it('says no when the connection is refused', async () => {
    const port = await listen((_, response) => response.end())
    await close(servers.pop()!)
    stubFetch(port)

    expect(await isServerReachable()).toBe(false)
  })

  // A server in trouble is still there, and shows its own error page
  it('says yes when the server answers with an error', async () => {
    stubFetch(await listen((_, response) => response.writeHead(500).end()))

    expect(await isServerReachable()).toBe(true)
  })

  it('stops waiting when it is cancelled', async () => {
    stubFetch(await listen(() => {}))
    const controller = new AbortController()
    const answer = isServerReachable(controller.signal)
    controller.abort()

    await expect(answer).resolves.toBe(false)
  })

  it('waits for a server that is slow to answer', async () => {
    const port = await listen((_, response) => {
      setTimeout(() => response.writeHead(204).end(), 300)
    })
    stubFetch(port)

    expect(await isServerReachable()).toBe(true)
  })
})
