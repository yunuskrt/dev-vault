'use client'

import React from 'react'
import { usePathname } from 'next/navigation'
import RetryButton from '@/components/dashboard/RetryButton'
import SystemPage from '@/components/dashboard/SystemPage'
import { pageErrorMessage } from '@/lib/error-text'

type Props = {
  error: unknown
  retry: () => void
}

const ErrorPage = ({ error, retry }: Props) => {
  const isDashboard = usePathname() === '/'

  return (
    <SystemPage
      title="This page couldn't load"
      message={pageErrorMessage(error)}
      action={<RetryButton retry={retry} />}
      link={isDashboard ? undefined : { href: '/', label: 'Go to dashboard' }}
    />
  )
}

export default ErrorPage
