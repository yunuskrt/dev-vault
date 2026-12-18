import { afterEach, describe, expect, it, vi } from 'vitest'

import { VaultError } from '@/lib/errors'
import { GitError } from '@/lib/git/errors'
import { failureResult } from '@/mcp/results'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('failureResult', () => {
  it("passes on the vault's and Git's own messages", () => {
    const missing = new VaultError(
      'ITEM_NOT_FOUND',
      'That item no longer exists.',
    )
    const offline = new GitError('TIMEOUT', 'Git took too long.')

    expect(failureResult(missing, 'get_item')).toEqual({
      content: [{ type: 'text', text: 'That item no longer exists.' }],
      isError: true,
    })
    expect(failureResult(offline, 'get_item').content).toEqual([
      { type: 'text', text: 'Git took too long.' },
    ])
  })

  it('tells the AI tool which command sets up a vault', () => {
    const unset = new VaultError(
      'VAULT_PATH_UNSET',
      "DevVault doesn't know where your vault is yet.",
    )

    expect(failureResult(unset, 'search_items').content).toEqual([
      { type: 'text', text: expect.stringContaining('`devvault init`') },
    ])
  })

  it('hides any other error, and logs it to stderr only', () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
    const printed = vi.spyOn(console, 'log')
    const error = new Error("EACCES: open '/Users/someone/private/key'")

    const result = failureResult(error, 'create_item')
    const text = JSON.stringify(result)

    expect(result.isError).toBe(true)
    expect(text).not.toContain('/Users/someone')
    expect(text).not.toContain('EACCES')
    expect(logged).toHaveBeenCalledOnce()
    expect(String(logged.mock.calls[0]?.[0])).toContain('create_item failed')
    expect(printed).not.toHaveBeenCalled()
  })
})
