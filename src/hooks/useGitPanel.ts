'use client'

import { createContext, useContext } from 'react'
import type { GitPanelState } from '@/types/dashboard'

type GitPanel = {
  git: GitPanelState
  // In other states there is nothing to commit, or something comes first
  canCommit: boolean
  // Shared, so every Commit and Sync is busy at the same time
  isCommitting: boolean
  commit: () => void
  isSyncing: boolean
  sync: () => void
}

export const GitPanelContext = createContext<GitPanel | null>(null)

export const useGitPanel = (): GitPanel => {
  const panel = useContext(GitPanelContext)
  if (!panel) throw new Error('useGitPanel needs a GitPanelContext')

  return panel
}
