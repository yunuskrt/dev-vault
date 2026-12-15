import React from 'react'

type Props = {
  // A bar above a dialog's buttons, not text between other text
  isBar?: boolean
  children: React.ReactNode
}

const AlertText = ({ isBar = false, children }: Props) => {
  return (
    <p
      role="alert"
      className={
        isBar
          ? 'shrink-0 border-t border-border px-4 py-3 text-sm wrap-anywhere text-destructive'
          : 'text-sm wrap-anywhere text-destructive'
      }
    >
      {children}
    </p>
  )
}

export default AlertText
