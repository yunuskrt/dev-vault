import {
  Code2,
  FileText,
  Image as ImageIcon,
  Link2,
  NotebookPen,
  Sparkles,
  SquareTerminal,
  type LucideIcon,
} from 'lucide-react'
import type { Item, ItemTypeId } from '@/types/vault'

export type ItemTypeMeta = {
  icon: LucideIcon
  color: string
  label: string
}

// No vault imports: client components use this file
export const ITEM_TYPE_META: Record<ItemTypeId, ItemTypeMeta> = {
  snippet: { icon: Code2, color: '#3b82f6', label: 'Snippet' },
  prompt: { icon: Sparkles, color: '#a855f7', label: 'Prompt' },
  command: { icon: SquareTerminal, color: '#f59553', label: 'Command' },
  note: { icon: NotebookPen, color: '#eab308', label: 'Note' },
  file: { icon: FileText, color: '#8996a3', label: 'File' },
  image: { icon: ImageIcon, color: '#e868e8', label: 'Image' },
  url: { icon: Link2, color: '#22c55e', label: 'URL' },
}

// In the order of the sidebar
export const ITEM_TYPE_IDS: readonly ItemTypeId[] = [
  'snippet',
  'prompt',
  'note',
  'command',
  'file',
  'image',
  'url',
]

// Takes undefined, because an empty collection has no type
export const colorForType = (type?: ItemTypeId): string | undefined =>
  type ? ITEM_TYPE_META[type].color : undefined

// Decides between types that are equally common
const TYPE_PRIORITY: ItemTypeId[] = [
  'snippet',
  'prompt',
  'command',
  'note',
  'file',
  'image',
  'url',
]

// Several when they are equally common, none for an empty collection
export const getDominantTypes = (
  collectionItems: readonly Item[],
): ItemTypeId[] => {
  if (collectionItems.length === 0) {
    return []
  }

  const counts = collectionItems.reduce<Partial<Record<ItemTypeId, number>>>(
    (acc, item) => ({ ...acc, [item.type]: (acc[item.type] ?? 0) + 1 }),
    {},
  )

  const highest = Math.max(...Object.values(counts))

  return TYPE_PRIORITY.filter((type) => counts[type] === highest)
}

export const getDominantTypeColor = (
  collectionItems: readonly Item[],
): string | undefined => colorForType(getDominantTypes(collectionItems)[0])
