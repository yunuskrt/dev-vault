import React from 'react'

type Props = {
  children?: React.ReactNode
}

const MarkdownTable = ({ children }: Props) => {
  return (
    <div className="overflow-x-auto wrap-normal">
      <table>{children}</table>
    </div>
  )
}

export default MarkdownTable
