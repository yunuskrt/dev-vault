import React from 'react'
import Link from 'next/link'

import { topicHref } from '@/lib/docs'
import type { DocsTopic } from '@/types/docs'

type Props = {
  topic: DocsTopic
}

const TopicCard = ({ topic }: Props) => {
  return (
    <Link
      href={topicHref(topic.slug)}
      className="flex h-full flex-col gap-1 rounded-lg border bg-card p-4 hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      <span className="font-medium">{topic.title}</span>
      <span className="text-sm text-muted-foreground">{topic.description}</span>
    </Link>
  )
}

export default TopicCard
