'use client'

import { useTransition } from 'react'
import { toast } from 'sonner'
import { openInEditor } from '@/actions/vault'
import { callAction } from '@/lib/call-action'

// Never disable the button meanwhile: a disabled one loses the focus
export const useOpenInEditor = (): ((path: string) => void) => {
  const [isOpening, startTransition] = useTransition()

  return (path) => {
    // A double click would open the file twice
    if (isOpening) return

    startTransition(async () => {
      const result = await callAction(() => openInEditor({ path }))
      if (!result.success) toast.error(result.error)
    })
  }
}
