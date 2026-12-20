import React from 'react'
import type { Metadata } from 'next'

import './globals.css'

import SiteFooter from '@/components/layout/SiteFooter'
import SiteHeader from '@/components/layout/SiteHeader'
import SkipLink from '@/components/layout/SkipLink'
import { HTML_CLASS } from '@/lib/fonts'

type Props = {
  children: React.ReactNode
}

export const metadata: Metadata = {
  title: {
    default: 'DevVault: your developer knowledge, versioned',
    template: '%s · DevVault',
  },
  // The npm package's description: package.json at the root
  description:
    'Your developer knowledge in a Git repository of your own: snippets, prompts, notes, commands, links, files and images.',
}

const RootLayout = ({ children }: Props) => {
  return (
    <html lang="en" className={HTML_CLASS}>
      <body className="flex min-h-full flex-col">
        <SkipLink />
        <SiteHeader />
        <main id="main" tabIndex={-1} className="flex-1 outline-none">
          {children}
        </main>
        <SiteFooter />
      </body>
    </html>
  )
}

export default RootLayout
