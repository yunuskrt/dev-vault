import React from 'react'
import SystemPage from '@/components/dashboard/SystemPage'

type Props = {}

const CollectionNotFoundPage = ({}: Props) => {
  return (
    <SystemPage
      title="Collection not found"
      message="It may have been deleted or renamed on another computer."
      link={{ href: '/collections', label: 'All collections' }}
    />
  )
}

export default CollectionNotFoundPage
