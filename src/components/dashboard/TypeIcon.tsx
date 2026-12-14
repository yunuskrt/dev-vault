import React from 'react'
import { ITEM_TYPE_META } from '@/lib/item-types'
import type { ItemTypeId } from '@/types/vault'

type Props = {
  type: ItemTypeId
  // Decorative, so it has no label
  chip?: boolean
}

const TypeIcon = ({ type, chip = false }: Props) => {
  const { icon: Icon, color, label } = ITEM_TYPE_META[type]

  if (chip) {
    return (
      <span
        className="flex size-8 shrink-0 items-center justify-center rounded-lg"
        style={{ backgroundColor: `${color}1f`, color }}
      >
        <Icon className="size-4" />
      </span>
    )
  }

  // Without role="img" a screen reader may skip the label of an svg
  return (
    <Icon
      className="size-4 shrink-0"
      style={{ color }}
      role="img"
      aria-label={label}
    />
  )
}

export default TypeIcon
