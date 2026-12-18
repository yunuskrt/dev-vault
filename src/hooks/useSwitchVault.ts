'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { switchToVault } from '@/actions/setup'
import { callAction } from '@/lib/call-action'
import { focusMain } from '@/lib/focus-main'
import type { ShownVault } from '@/types/setup'

// Settings, the palette and the setup screen open a vault the same way
export const useSwitchVault = () => {
  const router = useRouter()
  const [pendingPath, setPendingPath] = useState<string | null>(null)

  const open = async (vault: ShownVault): Promise<void> => {
    setPendingPath(vault.path)
    const result = await callAction(() => switchToVault({ path: vault.path }))
    setPendingPath(null)

    if (!result.success) {
      toast.error(result.error)
      // Its folder may have gone since the list was read
      router.refresh()
      return
    }

    toast.success(`Opened ${result.data.name}`)
    // The button goes with the page, so Tab goes on from the dashboard
    focusMain()
    // A page of an item or a collection belongs to the other vault
    router.push('/')
  }

  return { pendingPath, open }
}
