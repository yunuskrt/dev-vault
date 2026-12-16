'use client'

import React, { useId } from 'react'
import Link from 'next/link'
import SlowSpinner from '@/components/dashboard/SlowSpinner'
import { useNavigate } from '@/hooks/useNavigate'
import { cn } from '@/lib/utils'

type Props = Omit<React.ComponentProps<typeof Link>, 'href' | 'onNavigate'> & {
  href: string
  // Where the link is too narrow for a spinner after its text
  spinnerClassName?: string
  // For a page with unsaved text: it may ask before it calls `leave`
  onLeave?: (leave: () => void) => void
}

// For every link to another page. `CardLink` needs no server
const AppLink = ({
  href,
  spinnerClassName,
  onLeave,
  children,
  ...props
}: Props) => {
  const id = useId()
  const { push, pending } = useNavigate()

  return (
    <Link
      {...props}
      href={href}
      // Not called for a middle click or Ctrl+click
      onNavigate={(event) => {
        event.preventDefault()
        const leave = () => push(href, { source: id })
        if (onLeave) onLeave(leave)
        else leave()
      }}
    >
      {children}
      <SlowSpinner
        isPending={pending?.source === id}
        className={cn('ml-1', spinnerClassName)}
      />
    </Link>
  )
}

export default AppLink
