import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AiError } from '@/lib/ai/errors'
import { cleanTags, suggestTags } from '@/lib/ai/tags'
import type { AiItemInput } from '@/types/ai'

const ITEM: AiItemInput = {
  type: 'snippet',
  title: 'useDebounce',
  description: '',
  content: 'PRIVATE debounce code',
  language: 'typescript',
  tags: ['React'],
}

const modelAnswer = (text: string) =>
  Response.json({
    id: 'resp_1',
    object: 'response',
    created_at: 0,
    model: 'gpt-6-luna',
    status: 'completed',
    output: [
      {
        type: 'message',
        id: 'msg_1',
        role: 'assistant',
        status: 'completed',
        content: [{ type: 'output_text', text, annotations: [] }],
      },
    ],
  })

let fetchMock: ReturnType<typeof vi.fn>

const sentBody = (): Record<string, unknown> =>
  JSON.parse(fetchMock.mock.calls[0][1].body as string)

beforeEach(() => {
  fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
  vi.stubEnv('OPENAI_API_KEY', 'sk-test')
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe('cleanTags', () => {
  it('trims, drops `#` and lowers the case', () => {
    expect(cleanTags([' #Hooks ', '##TypeScript'], [])).toEqual([
      'hooks',
      'typescript',
    ])
  })

  it('drops repeats and the tags the item has, case ignored', () => {
    expect(cleanTags(['react', 'hooks', 'Hooks', 'docs'], ['React'])).toEqual([
      'hooks',
      'docs',
    ])
  })

  it('drops empty, too long and comma tags', () => {
    expect(cleanTags(['', '#', 'a'.repeat(51), 'a, b', 'ok'], [])).toEqual([
      'ok',
    ])
  })

  it("uses the vault's spelling when a tag matches one", () => {
    expect(cleanTags(['typescript', '#REACT'], [], ['TypeScript'])).toEqual([
      'TypeScript',
      'react',
    ])
  })

  it('keeps at most five', () => {
    expect(cleanTags(['a', 'b', 'c', 'd', 'e', 'f', 'g'], [])).toEqual([
      'a',
      'b',
      'c',
      'd',
      'e',
    ])
  })
})

describe('suggestTags', () => {
  it('sends the item and both tag lists, and cleans the answer', async () => {
    fetchMock.mockImplementationOnce(async () =>
      modelAnswer('{"tags":["#React","hooks","debounce"]}'),
    )

    const tags = await suggestTags(ITEM, ['docker', 'hooks'])

    expect(tags).toEqual(['hooks', 'debounce'])
    const body = sentBody()
    expect(body.input).toContain('<item>')
    expect(body.input).toContain('PRIVATE debounce code')
    expect(body.input).toContain('Tags the item has: React')
    expect(body.input).toContain(
      "The vault's tags, most used first: docker, hooks",
    )
    expect(body.instructions).not.toContain('PRIVATE')
    expect(body.reasoning).toEqual({ effort: 'none' })
    expect(body.text).toMatchObject({ format: { name: 'item_tags' } })
  })

  it('gives an empty list when nothing new is left', async () => {
    fetchMock.mockImplementationOnce(async () =>
      modelAnswer('{"tags":["react"]}'),
    )

    await expect(suggestTags(ITEM, [])).resolves.toEqual([])
  })

  it('sends nothing for an item with no title and no text', async () => {
    const error = await suggestTags(
      { ...ITEM, title: '', content: '' },
      [],
    ).catch((caught: unknown) => caught)

    expect((error as AiError).code).toBe('NOTHING_TO_SEND')
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
