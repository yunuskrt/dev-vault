'use client'

import React, { startTransition, useEffect, useOptimistic } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { NavigationContext, type NavigateOptions } from '@/hooks/useNavigate'
import { cancelNavigation, startNavigation } from '@/lib/latest-navigation'
import { UNREACHABLE_MESSAGE } from '@/lib/messages'
import { isServerReachable } from '@/lib/server-reachable'

type Props = {
  children: React.ReactNode
}

// Why it asks first: context/docs/code-notes.md § Navigation
const NavigationProvider = ({ children }: Props) => {
  const router = useRouter()
  // Back to null by itself when the page has changed
  const [pending, setPending] = useOptimistic<{ source?: string } | null>(null)

  // Back wins over a click that still asks for the server
  useEffect(() => {
    window.addEventListener('popstate', cancelNavigation)
    return () => window.removeEventListener('popstate', cancelNavigation)
  }, [])

  const navigate = (
    method: 'push' | 'replace',
    href: string,
    { scroll, source, onUnreachable }: NavigateOptions = {},
  ) => {
    const signal = startNavigation()

    startTransition(async () => {
      setPending({ source })
      const isReachable = await isServerReachable(signal)
      if (signal.aborted) return

      if (!isReachable) {
        // One id, so ten clicks show one toast
        toast.error(UNREACHABLE_MESSAGE, { id: 'unreachable' })
        onUnreachable?.()
        return
      }

      // After an await, React needs to be told again
      startTransition(() => router[method](href, { scroll }))
    })
  }

  return (
    <NavigationContext
      value={{
        push: (href, options) => navigate('push', href, options),
        replace: (href, options) => navigate('replace', href, options),
        pending,
      }}
    >
      {children}
    </NavigationContext>
  )
}

export default NavigationProvider
