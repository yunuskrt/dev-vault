'use client'

import { useTransition } from 'react'
import { toast } from 'sonner'
import { commitChanges } from '@/actions/vault'
import { callAction } from '@/lib/call-action'
import { pluralize } from '@/lib/format'

type Commit = {
  // Stays true until the new count is on screen
  isCommitting: boolean
  commit: () => void
}

export const useCommit = (): Commit => {
  const [isCommitting, startTransition] = useTransition()

  const commit = () => {
    startTransition(async () => {
      const result = await callAction(() => commitChanges({}))

      if (result.success) {
        toast.success(`Committed ${pluralize(result.data.files, 'file')}`)
      } else {
        toast.error(result.error)
      }
    })
  }

  return { isCommitting, commit }
}
