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

export type ItemTypeLabel =
  'Snippet' | 'Prompt' | 'Note' | 'Command' | 'File' | 'Image' | 'URL'

export type ItemType = {
  label: ItemTypeLabel
  icon: LucideIcon
  color: string
}

// The app's icons and colours, in its sidebar order: src/lib/item-types.ts
export const ITEM_TYPES: readonly ItemType[] = [
  { label: 'Snippet', icon: Code2, color: '#3b82f6' },
  { label: 'Prompt', icon: Sparkles, color: '#a855f7' },
  { label: 'Note', icon: NotebookPen, color: '#eab308' },
  { label: 'Command', icon: SquareTerminal, color: '#f59553' },
  { label: 'File', icon: FileText, color: '#8996a3' },
  { label: 'Image', icon: ImageIcon, color: '#e868e8' },
  { label: 'URL', icon: Link2, color: '#22c55e' },
]
