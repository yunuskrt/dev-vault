import React from 'react'
import type { Metadata } from 'next'

import './globals.css'

import SiteFooter from '@/components/layout/SiteFooter'
import SiteHeader from '@/components/layout/SiteHeader'
import SkipLink from '@/components/layout/SkipLink'
import { HTML_CLASS } from '@/lib/fonts'
import { SITE_ORIGIN } from '@/lib/links'
import { SITE_NAME, sharedMetadata } from '@/lib/metadata'

type Props = {
  children: React.ReactNode
}

const HOME_TITLE = 'DevVault: your developer knowledge, versioned'

// The npm package's description: package.json at the root
const DESCRIPTION =
  'Your developer knowledge in a Git repository of your own: snippets, prompts, notes, commands, links, files and images.'

export const metadata: Metadata = {
  // Not the base path: Next.js adds it to images, so it would show twice
  metadataBase: new URL(SITE_ORIGIN),
  title: {
    default: HOME_TITLE,
    template: `%s · ${SITE_NAME}`,
  },
  description: DESCRIPTION,
  ...sharedMetadata({ title: HOME_TITLE, description: DESCRIPTION, path: '/' }),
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
