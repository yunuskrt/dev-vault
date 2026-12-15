'use client'

import React, { useEffect, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { LoaderCircle, RotateCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { focusMain } from '@/lib/focus-main'
import { TOUCH_SIZE } from '@/lib/touch'

type Props = {
  // From an error page. Without it the page is loaded again
  retry?: () => void
}

const RetryButton = ({ retry }: Props) => {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  // A new attempt replaces this button, even when it fails again
  useEffect(() => {
    return () => {
      if (document.activeElement === document.body) focusMain()
    }
  }, [])

  const tryAgain = () => {
    // Not disabled meanwhile, as that would lose the focus
    if (isPending) return

    startTransition(() => {
      if (retry) retry()
      else router.refresh()
    })
  }

  return (
    <Button className={TOUCH_SIZE} aria-busy={isPending} onClick={tryAgain}>
      {isPending ? <LoaderCircle className="animate-spin" /> : <RotateCw />}
      Try again
    </Button>
  )
}

export default RetryButton
