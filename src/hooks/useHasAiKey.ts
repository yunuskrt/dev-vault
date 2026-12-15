'use client'

import { createContext, useContext } from 'react'

// Read by the layout on each request, so a restart with a key shows it
export const HasAiKeyContext = createContext(false)

export const useHasAiKey = (): boolean => useContext(HasAiKeyContext)
