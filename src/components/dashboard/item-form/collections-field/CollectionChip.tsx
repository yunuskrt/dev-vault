import React from 'react'
import { X } from 'lucide-react'
import { Badge } from '@/components/ui/badge'

type Props = {
  // The remove button's, so the field can move the focus to it
  id: string
  name: string
  onRemove: () => void
}

const CollectionChip = ({ id, name, onRemove }: Props) => {
  return (
    <Badge
      variant="secondary"
      className="h-auto max-w-full shrink gap-1 py-0.5 pr-0.5 font-normal wrap-anywhere whitespace-normal"
    >
      {name}
      <button
        id={id}
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${name}`}
        className="inline-flex size-6 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none hover:bg-foreground/10 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 pointer-coarse:size-11"
      >
        <X className="size-3.5" />
      </button>
    </Badge>
  )
}

export default CollectionChip
