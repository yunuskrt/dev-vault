'use client'

import React from 'react'
import { LoaderCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { TOUCH_SIZE } from '@/lib/touch'
import type { SetupForm } from '@/hooks/useSetupForm'

type Props = {
  form: SetupForm
  label: string
  variant?: 'default' | 'outline'
  // Without it, the button submits its form
  onClick?: () => void
}

const SetupButton = ({ form, label, variant = 'default', onClick }: Props) => {
  const isWorking = form.working !== null

  return (
    <Button
      type={onClick ? 'button' : 'submit'}
      variant={variant}
      className={TOUCH_SIZE}
      // Not disabled, as that would lose the focus
      aria-disabled={isWorking}
      onClick={(event) => {
        if (isWorking) {
          event.preventDefault()
          return
        }
        onClick?.()
      }}
    >
      {isWorking && variant === 'default' && (
        <LoaderCircle className="animate-spin" />
      )}
      {label}
    </Button>
  )
}

export default SetupButton
