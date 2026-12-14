import React from 'react'
import { Badge } from '@/components/ui/badge'

type Props = {
  tags: string[]
}

const ItemTags = ({ tags }: Props) => {
  if (tags.length === 0) return null

  return (
    <section>
      <h3 className="mb-2 text-xs font-medium text-muted-foreground uppercase">
        Tags
      </h3>
      <div className="flex flex-wrap gap-2">
        {tags.map((tag) => (
          <Badge
            key={tag}
            variant="secondary"
            className="h-auto max-w-full shrink font-normal wrap-anywhere whitespace-normal"
          >
            #{tag}
          </Badge>
        ))}
      </div>
    </section>
  )
}

export default ItemTags
