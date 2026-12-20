'use client'

import React from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { Button } from '@/components/ui/button'

type Props = {
  id: string
  children: React.ReactNode
}

const SectionLink = ({ id, children }: Props) => {
  const pathname = usePathname()

  // Link scrolls to the section but leaves the focus on itself
  const showSection = (event: React.MouseEvent<HTMLAnchorElement>) => {
    const isPlainClick =
      event.button === 0 &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.shiftKey &&
      !event.altKey
    const section = document.getElementById(id)
    if (!isPlainClick || pathname !== '/' || !section) return
    event.preventDefault()
    section.scrollIntoView()
    section.focus({ preventScroll: true })
    window.history.pushState(null, '', `#${id}`)
  }

  return (
    <Button asChild variant="ghost" className="hidden sm:inline-flex">
      <Link href={`/#${id}`} onClick={showSection}>
        {children}
      </Link>
    </Button>
  )
}

export default SectionLink
