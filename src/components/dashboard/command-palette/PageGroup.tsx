import React from 'react'
import { Folder, Settings, type LucideIcon } from 'lucide-react'
import PaletteRow from '@/components/dashboard/command-palette/PaletteRow'
import { CommandGroup } from '@/components/ui/command'
import type {
  PalettePage,
  PalettePageIcon,
} from '@/lib/command-palette/entries'
import { ITEM_TYPE_META } from '@/lib/item-types'
import { PRIMARY_NAV_ICONS } from '@/lib/nav-icons'

type Props = {
  pages: PalettePage[]
  onOpen: (href: string) => void
}

const PAGE_ICONS: Record<PalettePageIcon, LucideIcon> = {
  ...PRIMARY_NAV_ICONS,
  collections: Folder,
  settings: Settings,
}

const PageGroup = ({ pages, onOpen }: Props) => {
  if (pages.length === 0) return null

  return (
    <CommandGroup heading="Go to">
      {pages.map((page) => {
        const { icon: Icon, color } =
          'type' in page
            ? ITEM_TYPE_META[page.type]
            : { icon: PAGE_ICONS[page.icon], color: undefined }
        return (
          <PaletteRow
            key={page.value}
            value={page.value}
            icon={
              // Not `TypeIcon`, which would read the name a second time
              <Icon
                aria-hidden="true"
                className="size-4 shrink-0"
                style={{ color }}
              />
            }
            onRun={() => onOpen(page.href)}
          >
            {page.label}
          </PaletteRow>
        )
      })}
    </CommandGroup>
  )
}

export default PageGroup
