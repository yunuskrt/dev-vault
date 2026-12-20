import React from 'react'
import type { Metadata } from 'next'

import { README_URL } from '@/lib/links'

type Props = {}

export const metadata: Metadata = {
  title: 'Docs',
}

const DocsPage = ({}: Props) => {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4 px-4 py-16 sm:px-6">
      <h1 className="text-3xl font-semibold tracking-tight">Docs</h1>
      <p className="text-muted-foreground">
        The guide is coming soon. Until then,{' '}
        <a
          href={README_URL}
          className="rounded-sm text-primary-text underline underline-offset-4 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
        >
          the README on GitHub
        </a>{' '}
        covers every step.
      </p>
    </div>
  )
}

export default DocsPage
