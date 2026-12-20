import React from 'react'
import Link from 'next/link'

import GitHubIcon from '@/components/icons/GitHubIcon'
import { Button } from '@/components/ui/button'
import { GITHUB_URL } from '@/lib/links'
import { cn } from '@/lib/utils'

type Props = {
  isCentered?: boolean
}

const DocsAndGitHub = ({ isCentered = false }: Props) => {
  return (
    <div className={cn('flex flex-wrap gap-3', isCentered && 'justify-center')}>
      <Button asChild size="lg">
        <Link href="/docs/">Read the docs</Link>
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
