import React from 'react'

import type { Point } from '@/types/point'

type Props = {
  points: readonly Point[]
}

const PointList = ({ points }: Props) => {
  return (
    <ul className="grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
      {points.map(({ icon: Icon, title, text }) => (
        <li key={title} className="flex flex-col gap-2">
          <span className="flex size-9 items-center justify-center rounded-lg border bg-card">
            <Icon aria-hidden="true" className="size-4 text-primary-text" />
          </span>
          <h3 className="font-medium">{title}</h3>
          <p className="text-sm text-muted-foreground">{text}</p>
        </li>
      ))}
    </ul>
  )
}

export default PointList
