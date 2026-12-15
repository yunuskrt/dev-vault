import React from 'react'
import SystemPage from '@/components/dashboard/SystemPage'

type Props = {}

const NotFoundPage = ({}: Props) => {
  return (
    <SystemPage
      title="Page not found"
      message="There is no page at this address."
      link={{ href: '/', label: 'Go to dashboard' }}
    />
  )
}

export default NotFoundPage
