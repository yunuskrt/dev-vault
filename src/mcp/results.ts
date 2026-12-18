import 'server-only'

import type { CallToolResult } from '@modelcontextprotocol/server'

import { VaultError } from '@/lib/errors'
import { describeForLog, GitError } from '@/lib/git/errors'

type ToolError = CallToolResult & { isError: true }

// The app's message tells a person to save again, which would fail here
const STALE_REVISION =
  'This item changed since you read it. Call get_item again, check the change, and retry with the new revision.'

// The app shows its setup screen here; an AI tool needs the command
const NO_VAULT =
  "DevVault doesn't know where the vault is yet. Ask the user to run `devvault init` in a terminal to create or connect one, then try again."

const UNKNOWN_FAILURE =
  "Something went wrong in the vault. DevVault's log has the details."

// JSON, so clients that skip `structuredContent` still get the data
export const dataResult = <T extends Record<string, unknown>>(
  data: T,
): { content: CallToolResult['content']; structuredContent: T } => ({
  content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
  structuredContent: data,
})

export const doneResult = <T extends Record<string, unknown>>(
  text: string,
  data: T,
): { content: CallToolResult['content']; structuredContent: T } => ({
  content: [{ type: 'text', text }],
  structuredContent: data,
})

export const errorResult = (message: string): ToolError => ({
  content: [{ type: 'text', text: message }],
  isError: true,
})

// Vault and Git messages are written for users: no path outside the vault
export const failureResult = (error: unknown, context: string): ToolError => {
  if (error instanceof VaultError && error.code === 'ITEM_CHANGED') {
    return errorResult(STALE_REVISION)
  }
  if (error instanceof VaultError && error.code === 'VAULT_PATH_UNSET') {
    return errorResult(NO_VAULT)
  }
  if (error instanceof VaultError || error instanceof GitError) {
    return errorResult(error.message)
  }

  // stderr: stdout carries only the protocol
  console.error(`[devvault] ${context} failed: ${describeForLog(error)}`)
  return errorResult(UNKNOWN_FAILURE)
}
