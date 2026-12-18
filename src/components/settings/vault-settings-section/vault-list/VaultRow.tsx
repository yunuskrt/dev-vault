'use client'

import React from 'react'
import { Loader2 } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { TOUCH_SIZE } from '@/lib/touch'
import type { ShownVault } from '@/types/setup'

type Props = {
  vault: ShownVault
  canChange: boolean
  // The folder of the vault being opened, which locks every row
  pendingPath: string | null
  onOpen: () => void
  onForget: (opener: HTMLElement) => void
}

const PROBLEMS: Record<ShownVault['state'], string | null> = {
  ready: null,
  missing: 'Folder missing',
  'not-a-vault': 'Not a vault any more',
}

const VaultRow = ({
  vault,
  canChange,
  pendingPath,
  onOpen,
  onForget,
}: Props) => {
  const { name, path, isOpen, state } = vault
  const problem = PROBLEMS[state]
  const isPending = pendingPath === path
  const isLocked = pendingPath !== null

  return (
    <li className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 space-y-1">
        <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
          <span className="wrap-anywhere">{name}</span>
          {isOpen && <Badge variant="secondary">Open</Badge>}
          {problem && (
            <span className="text-xs font-normal text-warning-text">
              {problem}
            </span>
          )}
        </p>
        <code className="block font-mono text-xs wrap-anywhere text-muted-foreground">
          {path}
        </code>
      </div>
      {canChange && !isOpen && (
        <div className="flex shrink-0 gap-2">
          <Button
            variant="outline"
            className={TOUCH_SIZE}
            disabled={isLocked || state !== 'ready'}
            onClick={onOpen}
          >
            {isPending && (
              <Loader2 aria-hidden="true" className="animate-spin" />
            )}
            {isPending ? 'Opening…' : 'Open'}
            <span className="sr-only"> {name}</span>
          </Button>
          <Button
            variant="outline"
            className={TOUCH_SIZE}
            disabled={isLocked}
            onClick={(event) => onForget(event.currentTarget)}
          >
            Forget<span className="sr-only"> {name}</span>
          </Button>
        </div>
      )}
    </li>
  )
}

export default VaultRow
