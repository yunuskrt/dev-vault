import React from 'react'
import { CommandItem } from '@/components/ui/command'
import { cn } from '@/lib/utils'

type Props = {
  // Unique in the whole palette
  value: string
  icon: React.ReactNode
  children: React.ReactNode
  // At the right end, such as why a row is greyed out
  note?: string | null
  isDisabled?: boolean
  onRun: () => void
}

const PaletteRow = ({
  value,
  icon,
  children,
  note,
  isDisabled = false,
  onRun,
}: Props) => {
  return (
    <CommandItem value={value} disabled={isDisabled} onSelect={onRun}>
      {/* Not the note, which says why the row is off */}
      <div
        className={cn(
          'flex min-w-0 flex-1 items-center gap-3',
          isDisabled && 'opacity-50',
        )}
      >
        {icon}
        <div className="min-w-0 flex-1">{children}</div>
      </div>
      {note && (
        <span className="shrink-0 text-xs text-muted-foreground">{note}</span>
      )}
    </CommandItem>
  )
}

export default PaletteRow
