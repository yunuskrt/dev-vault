'use client'

import React from 'react'
import './globals.css'
import RetryButton from '@/components/dashboard/RetryButton'
import { pageErrorMessage } from '@/lib/error-text'
import { HTML_CLASS } from '@/lib/fonts'

type Props = {
  error: unknown
  retry: () => void
}

// Replaces the root layout, so it brings its own <html>, fonts and styles
const GlobalErrorPage = ({ error, retry }: Props) => {
  return (
    <html lang="en" className={HTML_CLASS}>
      <body className="min-h-full">
        <title>DevVault</title>
        <main
          tabIndex={-1}
          className="flex min-h-dvh items-center justify-center p-6 outline-none"
        >
          <div className="w-full max-w-lg space-y-6">
            <div>
              <h1 className="text-lg font-semibold">
                DevVault couldn&apos;t load
              </h1>
              <p className="text-sm text-muted-foreground">
                {pageErrorMessage(error)}
              </p>
            </div>
            <RetryButton retry={retry} />
          </div>
        </main>
      </body>
    </html>
  )
}

export default GlobalErrorPage
