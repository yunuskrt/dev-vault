'use client'

import React from 'react'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useSwitchVault } from '@/hooks/useSwitchVault'
import { TOUCH_SIZE } from '@/lib/touch'
import type { ShownVault } from '@/types/setup'

type Props = {
  // Only those that can be opened
  vaults: ShownVault[]
}

const HEADING_ID = 'other-vaults-heading'

// A moved or unplugged vault doesn't mean setting one up again
const OtherVaults = ({ vaults }: Props) => {
  const { pendingPath, open } = useSwitchVault()

  return (
    <section aria-labelledby={HEADING_ID} className="space-y-3">
      <h2 id={HEADING_ID} className="text-sm font-medium">
        Open another of your vaults
      </h2>
      <ul className="divide-y divide-border rounded-lg border border-border">
        {vaults.map((vault) => {
          const isPending = pendingPath === vault.path
          return (
            <li
              key={vault.path}
              className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{vault.name}</p>
                <code className="font-mono text-xs wrap-anywhere text-muted-foreground">
                  {vault.path}
                </code>
              </div>
              <Button
                variant="outline"
                className={TOUCH_SIZE}
                disabled={pendingPath !== null}
                onClick={() => open(vault)}
              >
                {isPending && (
                  <Loader2 aria-hidden="true" className="animate-spin" />
                )}
                {isPending ? 'Opening…' : 'Open'}
                <span className="sr-only"> {vault.name}</span>
              </Button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export default OtherVaults
