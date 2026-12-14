import React from 'react'
import { ITEM_TYPE_META } from '@/lib/item-types'
import type { ItemTypeId } from '@/types/vault'

type Props = {
  type: ItemTypeId
}

const CardAccent = ({ type }: Props) => {
  const { color } = ITEM_TYPE_META[type]

  return (
    <span
      aria-hidden="true"
      className="absolute inset-y-0 left-0 w-1"
      style={{
        backgroundImage: `linear-gradient(to bottom, ${color}, ${color}33)`,
      }}
    />
  )
}

export default CardAccent
