import React from 'react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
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
            <Link href={link.href}>{link.label}</Link>
          </Button>
        )}
      </div>
    </>
  )
}

export default SystemPage
