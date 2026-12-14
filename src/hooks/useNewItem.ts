'use client'

import { createContext, useContext } from 'react'
import type { FormItemType } from '@/types/item-form'

type OpenNewItem = {
  // Gets the focus back on closing, when it is still on the page
  opener: HTMLElement
  type?: FormItemType
}

type NewItem = {
  openNewItem: (request: OpenNewItem) => void
}

export const NewItemContext = createContext<NewItem | null>(null)

export const useNewItem = (): NewItem => {
  const newItem = useContext(NewItemContext)
  if (!newItem) throw new Error('useNewItem needs a NewItemContext')

  return newItem
}
