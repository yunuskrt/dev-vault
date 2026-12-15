'use client'

import { createContext, useContext } from 'react'
import type { CollectionTarget } from '@/types/collection-form'

type OpenRequest = {
  // Gets the focus back on closing, when it is still on the page
  opener: HTMLElement
}

type CollectionDialogs = {
  openNewCollection: (request: OpenRequest) => void
  openEditCollection: (
    request: OpenRequest & { collection: CollectionTarget },
  ) => void
  openDeleteCollection: (
    request: OpenRequest & { collection: CollectionTarget },
  ) => void
}

export const CollectionDialogsContext = createContext<CollectionDialogs | null>(
  null,
)

export const useCollectionDialogs = (): CollectionDialogs => {
  const dialogs = useContext(CollectionDialogsContext)
  if (!dialogs) {
    throw new Error('useCollectionDialogs needs a CollectionDialogsContext')
  }

  return dialogs
}
