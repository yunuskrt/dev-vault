import React from 'react'
import { Wrench } from 'lucide-react'

type Props = {
  name: string
  input: string
  result: string
}

const ToolCall = ({ name, input, result }: Props) => {
  return (
    <li className="flex flex-col gap-2 rounded-lg border bg-background/60 p-3">
      <p className="flex items-center gap-2 font-mono text-xs">
        <Wrench aria-hidden="true" className="size-3.5 text-primary-text" />
        <span className="text-muted-foreground">devvault</span>
        <span className="font-medium text-foreground">{name}</span>
      </p>
      <pre className="overflow-x-auto font-mono text-xs whitespace-pre-wrap text-muted-foreground">
        {input}
      </pre>
      <p className="border-t pt-2 text-xs">{result}</p>
    </li>
  )
}

export default ToolCall
