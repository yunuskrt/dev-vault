'use client'

import React from 'react'
import { useRefreshOnReturn } from '@/hooks/useRefreshOnReturn'

type Props = {
  children: React.ReactNode
}

// A part of its own, as the hook needs to sit below NavigationProvider
const RefreshOnReturn = ({ children }: Props) => {
  useRefreshOnReturn()

  return <>{children}</>
}

export default RefreshOnReturn
