import React from 'react'
import { Button } from '@/components/ui/button'
import AppLink from '@/components/dashboard/AppLink'
import MainHeader from '@/components/dashboard/MainHeader'
import { TOUCH_SIZE } from '@/lib/touch'

type Props = {
  title: string
  message: string
  // The way on. Left out when it would lead to this same page
  link?: { href: string; label: string }
  // Comes first, and makes the link the second choice
  action?: React.ReactNode
}

const SystemPage = ({ title, message, link, action }: Props) => {
  return (
    <>
      <MainHeader title={title} subtitle={message} />
      <div className="flex flex-wrap gap-2 p-6">
        {action}
        {link && (
          <Button
            asChild
            variant={action ? 'outline' : 'default'}
            className={TOUCH_SIZE}
          >
            <AppLink href={link.href}>{link.label}</AppLink>
          </Button>
        )}
      </div>
    </>
  )
}

export default SystemPage
