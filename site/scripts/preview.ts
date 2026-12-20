// Serves the export as GitHub Pages does: under /dev-vault/, with 404.html

import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'

const OUT = path.resolve(__dirname, '..', 'out')
const BASE = '/dev-vault'
const HOST = '127.0.0.1'
const PORT = 3201

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.xml': 'application/xml',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
}

const isFile = (file: string): boolean => {
  try {
    return fs.statSync(file).isFile()
  } catch {
    return false
  }
}

// A file inside out/, or null for a path that leaves it or doesn't exist
const findFile = (pathname: string): string | null => {
  let decoded: string
  try {
    decoded = decodeURIComponent(pathname)
  } catch {
    return null
  }
  const inside = path.join(OUT, decoded)
  if (inside !== OUT && !inside.startsWith(OUT + path.sep)) return null
  for (const file of [inside, path.join(inside, 'index.html')]) {
    if (isFile(file)) return file
  }
  return null
}

const send = (
  response: http.ServerResponse,
  status: number,
  file: string,
): void => {
  const type = TYPES[path.extname(file)] ?? 'application/octet-stream'
  response.writeHead(status, { 'Content-Type': type })
  fs.createReadStream(file).pipe(response)
}

const handle = (
  request: http.IncomingMessage,
  response: http.ServerResponse,
): void => {
  const { pathname } = new URL(request.url ?? '/', `http://${HOST}`)
  if (pathname === BASE) {
    response.writeHead(301, { Location: `${BASE}/` })
    response.end()
    return
  }

  const file = pathname.startsWith(`${BASE}/`)
    ? findFile(pathname.slice(BASE.length))
    : null
  if (file) send(response, 200, file)
  else send(response, 404, path.join(OUT, '404.html'))
}

const main = (): void => {
  if (!isFile(path.join(OUT, 'index.html'))) {
    console.error('✗ No build to show. Run npm run build first.')
    process.exitCode = 1
    return
  }

  const server = http.createServer(handle)
  server.on('error', (error: NodeJS.ErrnoException) => {
    const isInUse = error.code === 'EADDRINUSE'
    console.error(isInUse ? `✗ Port ${PORT} is in use.` : `✗ ${error.message}`)
    process.exitCode = 1
  })
  server.listen(PORT, HOST, () => {
    console.log(`✓ The website is at http://${HOST}:${PORT}${BASE}/`)
    console.log('  Press Ctrl+C to stop.')
  })
}

main()
