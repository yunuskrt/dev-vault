import React from 'react'
import type { Metadata } from 'next'

import TopicCard from '@/components/docs/TopicCard'
import { DOCS_TOPICS } from '@/lib/docs'

type Props = {}

export const metadata: Metadata = {
  title: 'Docs',
}

const DocsPage = ({}: Props) => {
  return (
    <div className="flex max-w-3xl flex-col gap-8">
      <header className="flex flex-col gap-3">
        <h1 className="text-3xl font-semibold tracking-tight">Docs</h1>
        <p className="text-lg text-muted-foreground">
          How to install DevVault, set up a vault and use it. Each page is one
          short topic.
        </p>
      </header>
      <ul className="grid gap-3 sm:grid-cols-2">
        {DOCS_TOPICS.map((topic) => (
          <li key={topic.slug}>
            <TopicCard topic={topic} />
          </li>
        ))}
      </ul>
    </div>
  )
}

export default DocsPage
