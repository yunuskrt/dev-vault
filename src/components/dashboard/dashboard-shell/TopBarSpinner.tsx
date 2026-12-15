'use client'

import React from 'react'
import SlowSpinner from '@/components/dashboard/SlowSpinner'
import { useNavigate } from '@/hooks/useNavigate'

type Props = {}

// On a phone the clicked link is gone, as the sidebar has closed
const TopBarSpinner = ({}: Props) => {
  const { pending } = useNavigate()

  return (
    <SlowSpinner
      isPending={pending !== null}
      className="text-muted-foreground"
    />
  )
}

export default TopBarSpinner
