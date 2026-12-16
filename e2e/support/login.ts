import http from 'node:http'
import type { AddressInfo } from 'node:net'

export type RefusingServer = {
  // `127.0.0.1` and the port
  host: string
  // The logins that were tried, null for a request without one
  logins: (string | null)[]
  stop: () => Promise<void>
}

export const startRefusingServer = async (): Promise<RefusingServer> => {
  const logins: (string | null)[] = []
  const server = http.createServer((request, response) => {
    const [, encoded] = request.headers.authorization?.split(' ') ?? []
    logins.push(
      encoded === undefined ? null : Buffer.from(encoded, 'base64').toString(),
    )
    response.writeHead(401, { 'WWW-Authenticate': 'Basic realm="vault"' }).end()
  })

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  const { port } = server.address() as AddressInfo

  return {
    host: `127.0.0.1:${port}`,
    logins,
    stop: () =>
      new Promise((resolve) => {
        server.close(() => resolve())
        server.closeAllConnections()
      }),
  }
}
