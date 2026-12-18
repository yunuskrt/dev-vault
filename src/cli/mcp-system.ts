import { serveStdio } from '@modelcontextprotocol/server/stdio'

import type { McpSystem } from '@/cli/mcp'
import { describeForLog } from '@/lib/git/errors'

const log = (text: string): void => {
  process.stderr.write(`${text}\n`)
}

export const createMcpSystem = (
  setInterruptHandler: (handler: () => void) => void,
): McpSystem => ({
  log,
  isTerminal: Boolean(process.stdin.isTTY),
  serve: (createServer) =>
    new Promise((resolve) => {
      const handle = serveStdio(() => createServer(), {
        onerror: (error) => log(`[devvault] MCP: ${describeForLog(error)}`),
      })

      let isStopping = false
      const stop = (): void => {
        if (isStopping) return
        isStopping = true
        void handle.close().finally(() => resolve())
      }

      // The same events end the SDK's own transport
      process.stdin.once('end', stop)
      process.stdin.once('close', stop)
      // An AI tool may stop it with a signal rather than by closing stdin
      process.once('SIGTERM', stop)
      setInterruptHandler(stop)
    }),
})
