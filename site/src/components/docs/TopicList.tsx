'use client'

import React from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { DOCS_HOME, DOCS_TOPICS, topicHref } from '@/lib/docs'
import { cn } from '@/lib/utils'

type Props = {
  onChoose?: () => void
}

const LINKS = [
  { href: DOCS_HOME, title: 'Overview' },
  ...DOCS_TOPICS.map(({ slug, title }) => ({ href: topicHref(slug), title })),
]

const withoutSlash = (path: string) => path.replace(/\/$/, '')

const TopicList = ({ onChoose }: Props) => {
  const pathname = withoutSlash(usePathname())

  return (
    <ul className="flex flex-col gap-0.5">
      {LINKS.map(({ href, title }) => {
        const isCurrent = withoutSlash(href) === pathname
        return (
          <li key={href}>
            <Link
              href={href}
              aria-current={isCurrent ? 'page' : undefined}
              onClick={onChoose}
              className={cn(
                'flex min-h-9 items-center rounded-md px-3 text-sm text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none pointer-coarse:min-h-11',
                isCurrent && 'bg-muted font-medium text-foreground',
              )}
            >
              {title}
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

export default TopicList
