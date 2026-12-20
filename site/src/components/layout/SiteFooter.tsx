import React from 'react'

import { CHANGELOG_URL, GITHUB_URL, LICENSE_URL, NPM_URL } from '@/lib/links'

type Props = {}

const LINKS = [
  { label: 'GitHub', href: GITHUB_URL },
  { label: 'npm', href: NPM_URL },
  { label: 'Changelog', href: CHANGELOG_URL },
  { label: 'MIT license', href: LICENSE_URL },
]

const SiteFooter = ({}: Props) => {
  return (
    <footer className="border-t bg-sidebar">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>Runs on your computer. No account.</p>
        <ul className="flex flex-wrap gap-x-4 gap-y-1">
          {LINKS.map(({ label, href }) => (
            <li key={label}>
              <a
                href={href}
                className="inline-flex items-center justify-center rounded-sm hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none pointer-coarse:min-h-11 pointer-coarse:min-w-11"
              >
                {label}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </footer>
  )
}

export default SiteFooter
