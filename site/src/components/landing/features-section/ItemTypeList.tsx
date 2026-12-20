import React from 'react'

import { ITEM_TYPES } from '@/lib/item-types'

type Props = {}

const ItemTypeList = ({}: Props) => {
  return (
    <ul aria-label="Item types" className="flex flex-wrap gap-2">
      {ITEM_TYPES.map(({ label, icon: Icon, color }) => (
        <li
          key={label}
          className="flex items-center gap-2 rounded-lg border bg-card px-3 py-2 text-sm"
        >
          {/* A colour from the app's data, as its own cards use */}
          <Icon aria-hidden="true" className="size-4" style={{ color }} />
          {label}
        </li>
      ))}
    </ul>
  )
}

export default ItemTypeList
