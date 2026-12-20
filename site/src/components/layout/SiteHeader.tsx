import React from 'react'
import Link from 'next/link'

import GitHubIcon from '@/components/icons/GitHubIcon'
import BrandLink from '@/components/layout/site-header/BrandLink'
import SectionLink from '@/components/layout/site-header/SectionLink'
import { Button } from '@/components/ui/button'
import { GITHUB_URL } from '@/lib/links'

type Props = {}

const SECTIONS = [
  { label: 'AI', id: 'ai' },
  { label: 'Git', id: 'git' },
  { label: 'Commands', id: 'commands' },
]

const SiteHeader = ({}: Props) => {
  return (
    <header className="sticky top-0 z-40 border-b bg-card/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <BrandLink />
        <nav aria-label="Main" className="flex items-center gap-1">
          {SECTIONS.map(({ label, id }) => (
            <SectionLink key={id} id={id}>
              {label}
            </SectionLink>
          ))}
          <Button asChild variant="ghost">
            <Link href="/docs/">Docs</Link>
          </Button>
          <Button asChild variant="ghost" size="icon">
            <a href={GITHUB_URL} aria-label="DevVault on GitHub">
              <GitHubIcon className="size-4" />
            </a>
          </Button>
        </nav>
      </div>
    </header>
  )
}

export default SiteHeader
