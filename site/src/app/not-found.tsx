import React from 'react'
import type { Metadata } from 'next'
import Link from 'next/link'

import { Button } from '@/components/ui/button'

type Props = {}

export const metadata: Metadata = {
  title: 'Page not found',
}

const NotFound = ({}: Props) => {
  return (
    <div className="mx-auto flex max-w-3xl flex-col items-start gap-4 px-4 py-16 sm:px-6">
      <h1 className="text-3xl font-semibold tracking-tight">Page not found</h1>
      <p className="text-muted-foreground">
        This page doesn&apos;t exist. It may have moved.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button asChild>
          <Link href="/">Home</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/docs/">Docs</Link>
        </Button>
      </div>
    </div>
  )
}

export default NotFound
