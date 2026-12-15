import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { UNREACHABLE_MESSAGE } from '@/lib/messages'
import { uploadFile } from '@/lib/upload-file'

// Node has no XMLHttpRequest, so the events are sent by hand
class FakeRequest extends EventTarget {
  static last: FakeRequest
  upload = new EventTarget()
  responseText = ''
  method = ''
  url = ''
  body: FormData | null = null

  constructor() {
    super()
    FakeRequest.last = this
  }

  open(method: string, url: string) {
    this.method = method
    this.url = url
  }

  send(body: FormData) {
    this.body = body
  }

  abort() {
    this.dispatchEvent(new Event('abort'))
  }

  progress(loaded: number, total: number) {
    this.upload.dispatchEvent(
      Object.assign(new Event('progress'), { loaded, total }),
    )
  }

  sent() {
    this.upload.dispatchEvent(new Event('load'))
  }

  answer(text: string) {
    this.responseText = text
    this.dispatchEvent(new Event('load'))
  }

  fail() {
    this.dispatchEvent(new Event('error'))
  }
}

const ITEM = { id: 'a', type: 'file', title: 'A' }

const start = (file = new File(['hello'], 'a.txt')) => {
  const onProgress = vi.fn()
  const upload = uploadFile(
    { type: 'file', title: 'A', tags: ['x', 'y'], file },
    onProgress,
  )

  return { ...upload, onProgress, request: FakeRequest.last }
}

beforeEach(() => {
  vi.stubGlobal('XMLHttpRequest', FakeRequest)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('uploadFile', () => {
  it('sends the file with its fields to the upload route', async () => {
    const { request } = start()
    const body = request.body

    expect([request.method, request.url]).toEqual(['POST', '/api/items/upload'])
    expect(body?.get('type')).toBe('file')
    expect(body?.get('title')).toBe('A')
    expect(body?.get('tags')).toBe('x,y')
    expect(body?.has('description')).toBe(false)
    expect(await (body?.get('file') as File).text()).toBe('hello')
  })

  it('sends a description when there is one', () => {
    const file = new File(['hello'], 'a.txt')
    uploadFile(
      { type: 'file', title: 'A', description: 'Why', tags: [], file },
      vi.fn(),
    )

    expect(FakeRequest.last.body?.get('description')).toBe('Why')
  })

  it('sends each collection as its own entry, commas and all', () => {
    const file = new File(['hello'], 'a.txt')
    const collectionIds = ['a', 'b,c']
    uploadFile(
      { type: 'file', title: 'A', tags: [], collectionIds, file },
      vi.fn(),
    )

    expect(FakeRequest.last.body?.getAll('collectionIds')).toEqual(
      collectionIds,
    )
  })

  it('sends no collection when none was chosen', () => {
    expect(start().request.body?.has('collectionIds')).toBe(false)
  })

  it('gives the saved item', async () => {
    const { result, request } = start()
    request.answer(JSON.stringify({ success: true, data: { item: ITEM } }))

    expect(await result).toEqual({ success: true, data: ITEM })
  })

  it('gives the reason of a refusal', async () => {
    const { result, request } = start()
    request.answer(JSON.stringify({ success: false, error: 'Git ignores it.' }))

    expect(await result).toEqual({ success: false, error: 'Git ignores it.' })
  })

  it.each(['<h1>Error</h1>', '', 'null', '{}', '{"success":true}'])(
    'has its own words for the answer %j',
    async (text) => {
      const { result, request } = start()
      request.answer(text)

      expect(await result).toEqual({
        success: false,
        error: 'The upload could not be saved to your vault.',
      })
    },
  )

  it('says when DevVault could not be reached', async () => {
    const { result, request } = start()
    request.fail()

    expect(await result).toEqual({ success: false, error: UNREACHABLE_MESSAGE })
  })

  it('says when the file is gone instead', async () => {
    const file = new File(['hello'], 'a.txt')
    file.slice = () =>
      ({
        arrayBuffer: () => Promise.reject(new Error('NotReadableError')),
      }) as unknown as Blob
    const { result, request } = start(file)
    request.fail()

    expect(await result).toEqual({
      success: false,
      error: 'That file was changed or moved. Choose it again.',
    })
  })

  it('reports whole percents, and 100 only once all is sent', () => {
    const { onProgress, request } = start()
    request.progress(1, 3)
    request.progress(3, 3)
    request.progress(0, 0)
    request.sent()

    expect(onProgress.mock.calls.flat()).toEqual([33, 99, 100])
  })

  it('is null when cancelled', async () => {
    const { result, cancel } = start()
    cancel()

    expect(await result).toBeNull()
  })

  it('ignores a cancel once all is sent', async () => {
    const { result, cancel, request } = start()
    request.sent()
    cancel()
    request.answer(JSON.stringify({ success: true, data: { item: ITEM } }))

    expect(await result).toEqual({ success: true, data: ITEM })
  })
})
