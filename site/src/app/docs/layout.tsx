import React from 'react'

import DocsSidebar from '@/components/docs/DocsSidebar'
import TopicsMenu from '@/components/docs/TopicsMenu'

type Props = {
  children: React.ReactNode
}

const DocsLayout = ({ children }: Props) => {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 md:grid md:grid-cols-[13rem_minmax(0,1fr)] md:gap-10">
      <DocsSidebar />
      <div className="min-w-0 py-6 md:py-10">
        <TopicsMenu />
        {children}
      </div>
    </div>
  )
}

export default DocsLayout
