'use client'

import { createContext, useContext } from 'react'

export type NavigateOptions = {
  scroll?: boolean
  // What was clicked, for its spinner. Only an item from a search has none
  source?: string
  // When DevVault isn't running. The toast shows either way
  onUnreachable?: () => void
}

type Navigate = (href: string, options?: NavigateOptions) => void

type Navigation = {
  // As the router's own, but the page stays when the server isn't there
  push: Navigate
  replace: Navigate
  // Null when nothing loads
  pending: { source?: string } | null
}

export const NavigationContext = createContext<Navigation | null>(null)

export const useNavigate = (): Navigation => {
  const navigation = useContext(NavigationContext)
  if (!navigation) throw new Error('useNavigate needs a NavigationProvider')

  return navigation
}
