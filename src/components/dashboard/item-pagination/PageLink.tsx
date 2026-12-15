import React from 'react'
import { Button } from '@/components/ui/button'
import AppLink from '@/components/dashboard/AppLink'

type Props = {
  label: string
  // Null when there is no such page
  href: string | null
}

const CLASS_NAME = 'pointer-coarse:h-11 pointer-coarse:px-4'

const PageLink = ({ label, href }: Props) => {
  if (href === null) {
    return (
      <Button variant="outline" size="sm" className={CLASS_NAME} disabled>
        {label}
      </Button>
    )
  }

  return (
    <Button asChild variant="outline" size="sm" className={CLASS_NAME}>
      <AppLink href={href}>{label}</AppLink>
    </Button>
  )
}

export default PageLink
