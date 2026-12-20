import React from 'react'

import TopicList from '@/components/docs/TopicList'

type Props = {}

const DocsSidebar = ({}: Props) => {
  return (
    <nav
      aria-label="Docs"
      className="sticky top-14 hidden max-h-[calc(100dvh-3.5rem)] overflow-y-auto py-10 md:block"
    >
      <TopicList />
    </nav>
  )
}

export default DocsSidebar
