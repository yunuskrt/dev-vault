import fs from 'node:fs/promises'
import path from 'node:path'

import { Client } from '@modelcontextprotocol/client'
import { InMemoryTransport, type McpServer } from '@modelcontextprotocol/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { mcp, TERMINAL_NOTE, type McpTools } from '@/cli/mcp'
import { releaseKeptVault } from '@/lib/vault/config'
import {
  commitEverything,
  makeVault,
  setUpVaults,
  subjects,
} from '@/lib/vault/mutations/test-vault'

setUpVaults()

afterEach(() => {
  vi.restoreAllMocks()
  releaseKeptVault()
})

type Session = (client: Client) => Promise<void>

// The AI tool's side, in memory: it runs `session`, then hangs up
const runMcp = async (
  options: { isTerminal?: boolean; session?: Session } = {},
) => {
  const lines: string[] = []
  const tools: McpTools = {
    output: {
      warning: (text) => lines.push(`! ${text}`),
      error: (text) => lines.push(`✗ ${text}`),
    },
    system: {
      log: (text) => lines.push(text),
      isTerminal: options.isTerminal ?? false,
      serve: async (createServer: () => McpServer) => {
        const [clientSide, serverSide] = InMemoryTransport.createLinkedPair()
        await createServer().connect(serverSide)
        const client = new Client({ name: 'cli-test', version: '1.0.0' })
        await client.connect(clientSide)
        await options.session?.(client)
        await client.close()
      },
    },
  }

  const code = await mcp(tools)
  return { code, lines }
}

const enableAutoCommit = async (root: string): Promise<void> => {
  await fs.mkdir(path.join(root, '.devvault'), { recursive: true })
  await fs.writeFile(
    path.join(root, '.devvault/config.json'),
    JSON.stringify({
      schemaVersion: 1,
      name: 'test',
      autoCommit: true,
      defaultBranch: 'main',
    }),
  )
  commitEverything(root, 'Enable autoCommit')
}

describe('devvault mcp', () => {
  it('names the vault, then serves the tools until the AI tool hangs up', async () => {
    const root = await makeVault()
    let toolNames: string[] = []

    const { code, lines } = await runMcp({
      session: async (client) => {
        toolNames = (await client.listTools()).tools.map(({ name }) => name)
      },
    })

    expect(code).toBe(0)
    expect(lines).toEqual([`Vault: ${root}, from DEVVAULT_PATH`])
    expect(toolNames).toContain('search_items')
  })

  it('says what it is for only to a person in a terminal', async () => {
    await makeVault()

    expect((await runMcp({ isTerminal: true })).lines).toContain(TERMINAL_NOTE)
    expect((await runMcp()).lines).not.toContain(TERMINAL_NOTE)
  })

  it('serves without a vault, and every tool names devvault init', async () => {
    process.env.DEVVAULT_PATH = ''
    let answer = ''

    const { code, lines } = await runMcp({
      session: async (client) => {
        const result = await client.callTool({
          name: 'search_items',
          arguments: { query: 'docker' },
        })
        answer = JSON.stringify(result)
      },
    })

    expect(code).toBe(0)
    expect(lines).toEqual([
      expect.stringMatching(/^! No vault is set up yet\. Run `devvault init`/),
    ])
    expect(answer).toContain('"isError":true')
    expect(answer).toContain('`devvault init`')
  })

  it('writes nothing to stdout, which carries only the protocol', async () => {
    await makeVault()
    const stdout = vi.spyOn(process.stdout, 'write')
    const log = vi.spyOn(console, 'log')

    await runMcp({
      isTerminal: true,
      session: async (client) => {
        await client.callTool({
          name: 'create_item',
          arguments: { type: 'note', title: 'Quiet', content: 'x' },
        })
      },
    })

    expect(stdout).not.toHaveBeenCalled()
    expect(log).not.toHaveBeenCalled()
  })

  it('keeps the vault it started with when another one is opened', async () => {
    const first = await makeVault()
    let second = ''

    await runMcp({
      session: async (client) => {
        second = await makeVault()
        await client.callTool({
          name: 'create_item',
          arguments: { type: 'note', title: 'Kept here', content: 'x' },
        })
      },
    })

    expect(await fs.readdir(path.join(first, 'notes'))).toEqual([
      'kept-here.md',
    ])
    await expect(fs.readdir(path.join(second, 'notes'))).rejects.toThrow()
  })

  it('commits a waiting auto-commit before it ends', async () => {
    const root = await makeVault()
    await enableAutoCommit(root)

    await runMcp({
      session: async (client) => {
        await client.callTool({
          name: 'create_item',
          arguments: { type: 'note', title: 'Saved at the end', content: 'x' },
        })
      },
    })

    // At once: the auto-commit itself would wait five seconds
    expect(subjects(root)).toEqual([
      'Add note: Saved at the end',
      'Enable autoCommit',
    ])
  })
})
