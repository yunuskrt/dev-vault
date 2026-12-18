import { Client } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'

import { expect, test } from './fixtures'
import { PROJECT_ROOT } from './support/environment'
import { cardLink, visit } from './support/pages'

type ToolResult = {
  isError?: boolean
  content: { text?: string }[]
  structuredContent?: Record<string, unknown>
}

const TITLE = 'Saved by an AI tool'

// As an AI tool starts it, on the vault that the app shows
const connectMcp = async (env: NodeJS.ProcessEnv): Promise<Client> => {
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [
      '--import',
      'tsx',
      '--conditions=react-server',
      'src/cli/index.ts',
      'mcp',
    ],
    cwd: PROJECT_ROOT,
    env: Object.fromEntries(
      Object.entries(env).flatMap(([name, value]) =>
        value === undefined ? [] : [[name, value]],
      ),
    ),
    stderr: 'ignore',
  })
  const client = new Client({ name: 'e2e', version: '1.0.0' })
  await client.connect(transport)
  return client
}

const call = async (
  client: Client,
  name: string,
  args: Record<string, unknown>,
): Promise<ToolResult> => {
  const result = (await client.callTool({
    name,
    arguments: args,
  })) as ToolResult
  expect(result.isError, result.content[0]?.text).toBeFalsy()
  return result
}

test('an item an AI tool saves shows in the app, and goes when it deletes it', async ({
  page,
  vault,
}) => {
  const client = await connectMcp(vault.env)

  try {
    await call(client, 'create_item', {
      type: 'note',
      title: TITLE,
      content: 'Written through devvault mcp.',
      tags: ['mcp'],
    })

    await visit(page, '/items/note')
    await expect(cardLink(page, TITLE)).toBeVisible()
    expect(vault.read('notes/saved-by-an-ai-tool.md').body).toBe(
      'Written through devvault mcp.',
    )

    const read = await call(client, 'get_item', { id: 'saved-by-an-ai-tool' })
    await call(client, 'delete_item', {
      id: 'saved-by-an-ai-tool',
      revision: read.structuredContent?.revision,
    })

    await page.reload()
    await expect(cardLink(page, TITLE)).toHaveCount(0)
    expect(vault.has('notes/saved-by-an-ai-tool.md')).toBe(false)
  } finally {
    await client.close()
  }
})
