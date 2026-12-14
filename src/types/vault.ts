// Keep in step with `src/lib/vault/schema.ts`, which checks this shape

export type ItemTypeId =
  'snippet' | 'prompt' | 'note' | 'command' | 'file' | 'image' | 'url'

export type Collection = {
  id: string
  name: string
  description?: string
  updatedAt: string
}

type ItemBase = {
  id: string
  title: string
  description?: string
  collectionIds: string[]
  tags: string[]
  favorite: boolean
  pinned: boolean
  createdAt: string
  updatedAt: string
}

type CodeItem = ItemBase & {
  type: 'snippet' | 'command'
  content: string
  language: string
}

type TextItem = ItemBase & {
  type: 'prompt' | 'note'
  content: string
}

type UrlItem = ItemBase & {
  type: 'url'
  url: string
}

type ImageItem = ItemBase & {
  type: 'image'
  fileName: string
}

// `content` only when the file is text
type FileItem = ItemBase & {
  type: 'file'
  fileName: string
  content?: string
  language?: string
}

// By `type`, so a url item can't exist without its `url`
export type Item = CodeItem | TextItem | UrlItem | ImageItem | FileItem
