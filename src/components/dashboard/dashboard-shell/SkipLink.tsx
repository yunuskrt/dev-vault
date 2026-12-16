'use client'

import React from 'react'
import { focusMain } from '@/lib/focus-main'

type Props = {}

const SkipLink = ({}: Props) => {
  return (
    <a
      href="#main-content"
      onClick={(event) => {
        // Focus `main` without adding a hash to the URL
        event.preventDefault()
        focusMain()
      }}
      className="sr-only rounded-md bg-primary text-sm font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-3 focus:py-2 focus:ring-[3px] focus:ring-ring/50 focus:outline-none"
    >
      Skip to content
    </a>
  )
}

export default SkipLink
