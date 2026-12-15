import React from 'react'
import SystemPage from '@/components/dashboard/SystemPage'

type Props = {}

const TypeNotFoundPage = ({}: Props) => {
  return (
    <SystemPage
      title="Type not found"
      message="DevVault has no item type with this name."
      link={{ href: '/', label: 'Go to dashboard' }}
    />
  )
}

export default TypeNotFoundPage
