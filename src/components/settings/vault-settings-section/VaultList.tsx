'use client'

import React, { useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Plus } from 'lucide-react'
import AddVaultDialog from '@/components/settings/vault-settings-section/vault-list/AddVaultDialog'
import ForgetVaultDialog from '@/components/settings/vault-settings-section/vault-list/ForgetVaultDialog'
import VaultRow from '@/components/settings/vault-settings-section/vault-list/VaultRow'
import { Button } from '@/components/ui/button'
import { useSwitchVault } from '@/hooks/useSwitchVault'
import { TOUCH_SIZE } from '@/lib/touch'
import type { ShownVault } from '@/types/setup'

type Props = {
  vaults: ShownVault[]
  // False while `DEVVAULT_PATH` is set, which would win over any change
  canChange: boolean
  // From the palette's Add a vault
  isAddingAtStart: boolean
}

const HEADING_ID = 'vaults-heading'

const VaultList = ({ vaults, canChange, isAddingAtStart }: Props) => {
  const router = useRouter()
  const { pendingPath, open } = useSwitchVault()
  const [isAdding, setIsAdding] = useState(isAddingAtStart && canChange)
  const [wasAsked, setWasAsked] = useState(isAddingAtStart)
  const [forgetting, setForgetting] = useState<ShownVault | null>(null)
  const [isForgetOpen, setIsForgetOpen] = useState(false)
  const addRef = useRef<HTMLButtonElement>(null)
  const forgetOpener = useRef<HTMLElement | null>(null)

  // The palette on Settings itself: the page stays, only the URL changes
  if (isAddingAtStart !== wasAsked) {
    setWasAsked(isAddingAtStart)
    if (isAddingAtStart && canChange) setIsAdding(true)
  }

  const changeAdding = (next: boolean) => {
    setIsAdding(next)
    // Or a reload would open the dialog again
    if (!next && isAddingAtStart) router.replace('/settings', { scroll: false })
  }

  return (
    <section
      id="vaults"
      aria-labelledby={HEADING_ID}
      className="flex scroll-mt-6 flex-col gap-3"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          {/* Focused once a row is gone, as its buttons are too */}
          <h3
            id={HEADING_ID}
            tabIndex={-1}
            className="text-sm font-semibold outline-none"
          >
            Vaults
          </h3>
          <p className="text-sm text-muted-foreground">
            {canChange
              ? 'The vaults on this computer. Open one to work in it; the others stay as they are.'
              : "DEVVAULT_PATH chooses the vault, so these can't be opened, added or forgotten here."}
          </p>
        </div>
        {canChange && (
          <Button
            ref={addRef}
            variant="outline"
            className={TOUCH_SIZE}
            disabled={pendingPath !== null}
            onClick={() => changeAdding(true)}
          >
            <Plus aria-hidden="true" />
            Add a vault
          </Button>
        )}
      </div>

      {vaults.length === 0 ? (
        <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
          No vault is set up on this computer besides the one DEVVAULT_PATH
          opens.
        </p>
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border">
          {vaults.map((vault) => (
            <VaultRow
              key={vault.path}
              vault={vault}
              canChange={canChange}
              pendingPath={pendingPath}
              onOpen={() => open(vault)}
              onForget={(opener) => {
                forgetOpener.current = opener
                setForgetting(vault)
                setIsForgetOpen(true)
              }}
            />
          ))}
        </ul>
      )}

      <ForgetVaultDialog
        vault={forgetting}
        open={isForgetOpen}
        onOpenChange={setIsForgetOpen}
        returnFocus={(isForgotten) => {
          if (isForgotten) document.getElementById(HEADING_ID)?.focus()
          else forgetOpener.current?.focus()
        }}
      />
      <AddVaultDialog
        open={isAdding}
        onOpenChange={changeAdding}
        returnFocus={() => addRef.current?.focus()}
      />
    </section>
  )
}

export default VaultList
