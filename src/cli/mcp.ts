import type { McpServer } from '@modelcontextprotocol/server'

import type { Output } from '@/cli/output'
import { vaultLine } from '@/cli/vault-line'
import { VaultError } from '@/lib/errors'
import { keepFirstVault, resolveVaultPath } from '@/lib/vault/config'
import { flushPendingAutoCommits } from '@/lib/vault/mutations'
import { createMcpServer } from '@/mcp/server'

export type McpSystem = {
  // stderr: stdout carries only the protocol
  log: (text: string) => void
  // A person typed the command, rather than an AI tool starting it
  isTerminal: boolean
  // Ends when the AI tool closes the connection, or on Ctrl+C
  serve: (createServer: () => McpServer) => Promise<void>
}

// Only warnings and errors, which go to stderr
export type McpTools = {
  output: Pick<Output, 'warning' | 'error'>
  system: McpSystem
}

export const TERMINAL_NOTE =
  "This is DevVault's MCP server, for AI tools on this computer. An AI tool starts it and talks to it, so add `devvault mcp` to your AI tool instead; the README shows how. Ctrl+C stops it."

const NO_VAULT =
  'No vault is set up yet. Run `devvault init` to create or connect one. Until then, every tool says so.'

// The server starts either way, so the AI tool can pass the reason on
const describeVault = async ({ output, system }: McpTools): Promise<void> => {
  try {
    system.log(vaultLine(await resolveVaultPath()))
  } catch (error) {
    if (!(error instanceof VaultError)) throw error
    output.warning(error.code === 'VAULT_PATH_UNSET' ? NO_VAULT : error.message)
  }
}

export const mcp = async (tools: McpTools): Promise<number> => {
  // Until the AI tool starts it again, also when the app opens another
  keepFirstVault()
  await describeVault(tools)
  if (tools.system.isTerminal) tools.system.log(TERMINAL_NOTE)

  await tools.system.serve(createMcpServer)
  await flushPendingAutoCommits()
  return 0
}
