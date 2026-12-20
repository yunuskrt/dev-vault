import React from 'react'
import Link from 'next/link'

import GitHubIcon from '@/components/icons/GitHubIcon'
import { Button } from '@/components/ui/button'
import { DOCS_HOME } from '@/lib/docs'
import { GITHUB_URL } from '@/lib/links'
import { cn } from '@/lib/utils'

type Props = {
  isCentered?: boolean
  docsHref?: string
  docsLabel?: string
}

const DocsAndGitHub = ({
  isCentered = false,
  docsHref = DOCS_HOME,
  docsLabel = 'Read the docs',
}: Props) => {
  return (
    <div className={cn('flex flex-wrap gap-3', isCentered && 'justify-center')}>
      <Button asChild size="lg">
        <Link href={docsHref}>{docsLabel}</Link>
      </Button>
      <Button asChild size="lg" variant="outline">
        <a href={GITHUB_URL}>
          <GitHubIcon className="size-4" />
          GitHub
        </a>
      </Button>
    </div>
  )
}

export default DocsAndGitHub
