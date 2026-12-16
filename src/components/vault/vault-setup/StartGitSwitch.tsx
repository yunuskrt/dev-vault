'use client'

import React from 'react'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'

type Props = {
  id: string
  checked: boolean
  onChange: (checked: boolean) => void
}

const StartGitSwitch = ({ id, checked, onChange }: Props) => {
  return (
    <div className="flex items-start gap-3 rounded-lg border p-3">
      <Switch
        id={id}
        checked={checked}
        onCheckedChange={onChange}
        aria-describedby={`${id}-hint`}
        className="mt-0.5"
      />
      <div className="flex flex-col gap-1">
        <Label htmlFor={id}>Start Git in it</Label>
        <p id={`${id}-hint`} className="text-sm text-muted-foreground">
          This vault isn&apos;t in Git, so it has no history and can&apos;t
          sync.
        </p>
      </div>
    </div>
  )
}

export default StartGitSwitch
