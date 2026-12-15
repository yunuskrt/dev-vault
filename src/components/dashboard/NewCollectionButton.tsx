'use client'

import React from 'react'
import { FolderPlus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useCollectionDialogs } from '@/hooks/useCollectionDialogs'
import { TOUCH_SIZE } from '@/lib/touch'

type Props = {
  variant?: 'default' | 'outline'
}

// For a server page, which can't open the dialog itself
const NewCollectionButton = ({ variant = 'default' }: Props) => {
  const { openNewCollection } = useCollectionDialogs()

  return (
    <Button
      size="sm"
      variant={variant}
      className={TOUCH_SIZE}
      onClick={(event) => openNewCollection({ opener: event.currentTarget })}
    >
      <FolderPlus className="size-4" />
      New collection
    </Button>
  )
}

export default NewCollectionButton
