'use client'

import React, { useEffect, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { LoaderCircle, RotateCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { focusMain } from '@/lib/focus-main'
import { UNREACHABLE_MESSAGE } from '@/lib/messages'
import { isServerReachable } from '@/lib/server-reachable'
import { TOUCH_SIZE } from '@/lib/touch'

type Props = {
  // From an error page. Without it the page is loaded again
  retry?: () => void
  // Outline beside another primary button
  variant?: 'default' | 'outline'
}

const RetryButton = ({ retry, variant = 'default' }: Props) => {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [isUnreachable, setIsUnreachable] = useState(false)

  // A new attempt replaces this button, even when it fails again
  useEffect(() => {
    return () => {
      if (document.activeElement === document.body) focusMain()
    }
  }, [])

  const tryAgain = () => {
    // Not disabled meanwhile, as that would lose the focus
    if (isPending) return

    setIsUnreachable(false)
    startTransition(async () => {
      if (!(await isServerReachable())) {
        setIsUnreachable(true)
        return
      }

      startTransition(() => {
        if (retry) retry()
        else router.refresh()
      })
    })
  }

  return (
    <>
      <Button
        variant={variant}
        className={TOUCH_SIZE}
        aria-busy={isPending}
        onClick={tryAgain}
      >
        {isPending ? <LoaderCircle className="animate-spin" /> : <RotateCw />}
        Try again
      </Button>
      {/* Not a toast: the setup screen and the global error have none */}
      {isUnreachable && (
        <p role="alert" className="order-last w-full text-sm text-destructive">
          {UNREACHABLE_MESSAGE}
        </p>
      )}
    </>
  )
}

export default RetryButton
