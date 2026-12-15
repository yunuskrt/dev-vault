import React from 'react'
import {
  FolderPlus,
  GitCommitHorizontal,
  Loader2,
  Plus,
  RefreshCw,
  type LucideIcon,
} from 'lucide-react'
import PaletteRow from '@/components/dashboard/command-palette/PaletteRow'
import { CommandGroup } from '@/components/ui/command'
import type {
  PaletteActionId,
  PaletteActionRow,
} from '@/lib/command-palette/entries'

type Props = {
  actions: PaletteActionRow[]
  onRun: (id: PaletteActionId) => void
}

const ACTION_ICONS: Record<PaletteActionId, LucideIcon> = {
  'new-item': Plus,
  'new-collection': FolderPlus,
  commit: GitCommitHorizontal,
  sync: RefreshCw,
}

const ActionGroup = ({ actions, onRun }: Props) => {
  if (actions.length === 0) return null

  return (
    <CommandGroup heading="Actions">
      {actions.map(({ value, id, label, note, isDisabled, isBusy }) => {
        const Icon = isBusy ? Loader2 : ACTION_ICONS[id]
        return (
          <PaletteRow
            key={value}
            value={value}
            icon={
              <Icon
                aria-hidden="true"
                className={`size-4 shrink-0 ${isBusy ? 'animate-spin' : ''}`}
              />
            }
            note={note}
            isDisabled={isDisabled}
            onRun={() => onRun(id)}
          >
            {label}
          </PaletteRow>
        )
      })}
    </CommandGroup>
  )
}

export default ActionGroup
