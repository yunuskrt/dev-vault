import React from 'react'
import Link from 'next/link'

import { topicHref } from '@/lib/docs'
import { cn } from '@/lib/utils'
import type { DocsTopic } from '@/types/docs'

type Props = {
  topic: DocsTopic
  direction: 'previous' | 'next'
}

const TopicLink = ({ topic, direction }: Props) => {
  const isNext = direction === 'next'

  return (
    <Link
      href={topicHref(topic.slug)}
      className={cn(
        'flex min-h-11 flex-col gap-0.5 rounded-lg border bg-card px-4 py-3 hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
        isNext && 'sm:col-start-2 sm:items-end sm:text-right',
      )}
    >
      <span className="text-xs text-muted-foreground">
        {isNext ? 'Next' : 'Previous'}
      </span>
      <span className="font-medium">{topic.title}</span>
    </Link>
  )
}

export default TopicLink
