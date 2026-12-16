import React from 'react'

type Props = {
  label: string
  hint?: React.ReactNode
  children?: React.ReactNode
}

const InfoRow = ({ label, hint, children }: Props) => {
  return (
    <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <div className="flex min-w-0 flex-col gap-1.5">
        <p className="text-sm font-medium">{label}</p>
        {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </div>
  )
}

export default InfoRow
