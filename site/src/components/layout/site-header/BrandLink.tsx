import React from 'react'
import Link from 'next/link'
import { Boxes } from 'lucide-react'

type Props = {}

const BrandLink = ({}: Props) => {
  return (
    <Link
      href="/"
      aria-label="DevVault home"
      className="flex min-w-0 items-center gap-2 rounded-lg transition-opacity hover:opacity-80 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none pointer-coarse:min-h-11"
    >
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
        <Boxes aria-hidden="true" className="size-4" />
      </span>
      <span className="flex min-w-0 flex-col leading-tight">
        <span className="truncate text-sm font-semibold">DevVault</span>
        <span className="truncate text-xs text-muted-foreground">
          knowledge, versioned
        </span>
      </span>
    </Link>
  )
}

export default BrandLink
