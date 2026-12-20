import React from 'react'

import TopicLink from '@/components/docs/prev-next/TopicLink'
import { DOCS_TOPICS } from '@/lib/docs'

type Props = {
  slug: string
}

const PrevNext = ({ slug }: Props) => {
  const index = DOCS_TOPICS.findIndex((topic) => topic.slug === slug)
  const previous = DOCS_TOPICS[index - 1]
  const next = DOCS_TOPICS[index + 1]

  return (
    <nav
      aria-label="Previous and next topic"
      className="grid gap-3 border-t pt-6 sm:grid-cols-2"
    >
      {previous && <TopicLink topic={previous} direction="previous" />}
      {next && <TopicLink topic={next} direction="next" />}
    </nav>
  )
}

export default PrevNext
