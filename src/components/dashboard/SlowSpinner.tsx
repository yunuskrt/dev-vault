'use client'

import React, { useEffect, useState } from 'react'
import { LoaderCircle } from 'lucide-react'
import { cn } from '@/lib/utils'

type Props = {
  isPending: boolean
  className?: string
  // Shown while there is no spinner, such as an icon in the same place
  children?: React.ReactNode
}

const SLOW_AFTER_MS = 200

// Nothing at first, as a spinner that only flashes by looks like a fault
const SlowSpinner = ({ isPending, className, children }: Props) => {
  const [isSlow, setIsSlow] = useState(false)

  useEffect(() => {
    if (!isPending) return

    const timer = setTimeout(() => setIsSlow(true), SLOW_AFTER_MS)
    return () => {
      clearTimeout(timer)
      setIsSlow(false)
    }
  }, [isPending])

  if (!isPending || !isSlow) return children

  return (
    <LoaderCircle
      aria-hidden="true"
      className={cn(
        'inline-block size-3.5 shrink-0 animate-spin motion-reduce:animate-none',
        className,
      )}
    />
  )
}

export default SlowSpinner
