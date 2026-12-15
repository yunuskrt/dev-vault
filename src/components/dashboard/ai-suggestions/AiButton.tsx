'use client'

import React from 'react'
import { LoaderCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { TOUCH_SIZE } from '@/lib/touch'

type Props = {
  id: string
  label: string
  icon: React.ReactNode
  isRunning: boolean
  onClick: () => void
}

const AiButton = ({ id, label, icon, isRunning, onClick }: Props) => {
  return (
    <Button
      id={id}
      type="button"
      variant="outline"
      size="sm"
      className={TOUCH_SIZE}
      disabled={isRunning}
      onClick={onClick}
    >
      {isRunning ? <LoaderCircle className="animate-spin" /> : icon}
      {label}
    </Button>
  )
}

export default AiButton
