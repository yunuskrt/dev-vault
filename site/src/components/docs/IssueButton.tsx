import React from 'react'

import GitHubIcon from '@/components/icons/GitHubIcon'
import { Button } from '@/components/ui/button'
import { ISSUES_URL } from '@/lib/links'

type Props = {}

const IssueButton = ({}: Props) => {
  return (
    <div>
      <Button asChild size="lg" variant="outline">
        <a href={ISSUES_URL}>
          <GitHubIcon className="size-4" />
          Open an issue
        </a>
      </Button>
    </div>
  )
}

export default IssueButton
