import { UNREACHABLE_MESSAGE } from '@/lib/messages'
import { reloadAtDashboard, shownVaultKey } from '@/lib/shown-vault'
import type { ItemFormInput, UploadItemType } from '@/types/item-form'
import type { Item } from '@/types/vault'

const UPLOAD_URL = '/api/items/upload'

const UNREADABLE_ANSWER = 'The upload could not be saved to your vault.'

const FILE_GONE = 'That file was changed or moved. Choose it again.'

type UploadInput = Pick<
  ItemFormInput,
  'title' | 'description' | 'tags' | 'collectionIds'
> & {
  type: UploadItemType
  file: File
}

export type UploadResult =
  { success: true; data: Item } | { success: false; error: string }

type Upload = {
  // Null when it was cancelled
  result: Promise<UploadResult | null>
  // Does nothing once the whole file is sent: the server is saving it
  cancel: () => void
}

const uploadForm = (input: UploadInput): FormData => {
  const form = new FormData()
  form.set('type', input.type)
  form.set('title', input.title)
  if (input.description) form.set('description', input.description)
  form.set('tags', input.tags.join(','))
  // One entry each, as an id written by hand may hold a comma
  for (const id of input.collectionIds ?? []) form.append('collectionIds', id)
  form.set('file', input.file)
  // The route refuses it when another vault was opened meanwhile
  const vaultKey = shownVaultKey()
  if (vaultKey) form.set('vaultKey', vaultKey)

  return form
}

const readAnswer = (text: string): UploadResult => {
  try {
    const answer = JSON.parse(text)

    if (answer.success) return { success: true, data: answer.data.item }
    if (typeof answer.error === 'string')
      return { success: false, error: answer.error }
  } catch {
    // Not from our route, such as an error page
  }

  return { success: false, error: UNREADABLE_ANSWER }
}

// The browser sends the same event for a lost connection and a lost file
const explainFailure = async (file: File): Promise<UploadResult> => {
  try {
    await file.slice(0, 1).arrayBuffer()
    return { success: false, error: UNREACHABLE_MESSAGE }
  } catch {
    return { success: false, error: FILE_GONE }
  }
}

// Not `fetch`, which can't tell how much was sent
export const uploadFile = (
  input: UploadInput,
  onProgress: (percent: number) => void,
): Upload => {
  const request = new XMLHttpRequest()
  let isSent = false

  request.upload.addEventListener('progress', ({ loaded, total }) => {
    // 100 means sent, which only the `load` event says
    if (total > 0) onProgress(Math.min(99, Math.floor((loaded / total) * 100)))
  })
  request.upload.addEventListener('load', () => {
    isSent = true
    onProgress(100)
  })

  const result = new Promise<UploadResult | null>((resolve) => {
    request.addEventListener('load', () => {
      // Another vault is open: the page shows it, as an action's would
      if (request.status === 409) reloadAtDashboard()
      resolve(readAnswer(request.responseText))
    })
    request.addEventListener('error', () => resolve(explainFailure(input.file)))
    request.addEventListener('abort', () => resolve(null))
  })

  request.open('POST', UPLOAD_URL)
  request.send(uploadForm(input))

  return {
    result,
    cancel: () => {
      if (!isSent) request.abort()
    },
  }
}
