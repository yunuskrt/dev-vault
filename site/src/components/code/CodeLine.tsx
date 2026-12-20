import React from 'react'

type Props = {
  code: string
}

const CodeLine = ({ code }: Props) => {
  return (
    <pre className="overflow-x-auto rounded-lg border bg-card px-4 py-3 font-mono text-sm">
      <code>
        <span aria-hidden="true" className="text-muted-foreground select-none">
          ${' '}
        </span>
        {code}
      </code>
    </pre>
  )
}

export default CodeLine
