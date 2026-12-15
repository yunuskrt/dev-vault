import React from 'react'

type Props = {
  message: string
  // Such as a button that fills the empty place
  children?: React.ReactNode
}

const EmptyState = ({ message, children }: Props) => {
  if (!children) {
    return (
      <p className="rounded-lg border border-dashed border-border px-6 py-10 text-center text-sm text-muted-foreground">
        {message}
      </p>
    )
  }

  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border px-6 py-10 text-center">
      <p className="text-sm text-muted-foreground">{message}</p>
      {children}
    </div>
  )
}

export default EmptyState
