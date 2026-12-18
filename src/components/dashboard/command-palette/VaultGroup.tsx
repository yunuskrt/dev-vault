import React from 'react'
import { FolderGit2, Plus } from 'lucide-react'
import PaletteRow from '@/components/dashboard/command-palette/PaletteRow'
import { CommandGroup } from '@/components/ui/command'
import type { PaletteVault } from '@/lib/command-palette/entries'
import type { ShownVault } from '@/types/setup'

type Props = {
  vaults: PaletteVault[]
  onOpen: (vault: ShownVault) => void
  onAdd: () => void
}

const VaultGroup = ({ vaults, onOpen, onAdd }: Props) => {
  if (vaults.length === 0) return null

  return (
    <CommandGroup heading="Vaults">
      {vaults.map(({ value, label, vault }) => {
        const Icon = vault ? FolderGit2 : Plus
        return (
          <PaletteRow
            key={value}
            value={value}
            icon={<Icon aria-hidden="true" className="size-4 shrink-0" />}
            onRun={() => (vault ? onOpen(vault) : onAdd())}
          >
            <p className="truncate">{label}</p>
          </PaletteRow>
        )
      })}
    </CommandGroup>
  )
}

export default VaultGroup
