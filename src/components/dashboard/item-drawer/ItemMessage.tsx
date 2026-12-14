import React from 'react'

type Props = {
  children: React.ReactNode
}

const ItemMessage = ({ children }: Props) => {
  return (
    <p className="text-sm wrap-anywhere text-muted-foreground">{children}</p>
  )
}

export default ItemMessage
