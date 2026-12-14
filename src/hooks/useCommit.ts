'use client'

import { useTransition } from 'react'
import { toast } from 'sonner'
import { commitChanges } from '@/actions/vault'
import { pluralize } from '@/lib/format'
import { UNREACHABLE_MESSAGE } from '@/lib/messages'

type Commit = {
  // Stays true until the new count is on screen
  isCommitting: boolean
  commit: () => void
}

export const useCommit = (): Commit => {
  const [isCommitting, startTransition] = useTransition()

  const commit = () => {
    startTransition(async () => {
      try {
        const result = await commitChanges({})

        if (result.success) {
          toast.success(`Committed ${pluralize(result.data.files, 'file')}`)
        } else {
          toast.error(result.error)
        }
      } catch {
        toast.error(UNREACHABLE_MESSAGE)
      }
    })
  }

  return { isCommitting, commit }
}
