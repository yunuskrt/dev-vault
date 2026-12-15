'use client'

import { createContext, useContext } from 'react'
import type { CollectionOption } from '@/types/dashboard'

// Every collection in the vault, sorted by name, for the item forms
export const CollectionOptionsContext = createContext<CollectionOption[]>([])

export const useCollectionOptions = (): CollectionOption[] =>
  useContext(CollectionOptionsContext)
