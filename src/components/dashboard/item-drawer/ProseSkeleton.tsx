import React from 'react'

type Props = {}

const ProseSkeleton = ({}: Props) => {
  return (
    <div
      role="status"
      aria-label="Loading"
      className="flex shrink-0 animate-pulse flex-col gap-3"
    >
      <div className="h-4 w-11/12 rounded bg-muted" />
      <div className="h-4 w-full rounded bg-muted" />
      <div className="h-4 w-2/3 rounded bg-muted" />
    </div>
  )
}

export default ProseSkeleton
