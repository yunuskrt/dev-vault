import React from 'react'

type Props = React.ComponentProps<'table'>

const DocsTable = ({ children }: Props) => {
  return (
    <div className="rounded-lg border bg-card">
      <table className="w-full text-left text-sm">{children}</table>
    </div>
  )
}

export default DocsTable
