import React from 'react'

import CopyButton from '@/components/code/CopyButton'
import type { TerminalStep } from '@/types/terminal'

type Props = {
  title: string
  steps: TerminalStep[]
}

const Terminal = ({ title, steps }: Props) => {
  return (
    <figure className="overflow-hidden rounded-xl border bg-sidebar">
      <figcaption className="flex h-10 items-center gap-2 border-b px-4">
        <span aria-hidden="true" className="flex gap-1.5">
          <span className="size-3 rounded-full bg-muted" />
          <span className="size-3 rounded-full bg-muted" />
          <span className="size-3 rounded-full bg-muted" />
        </span>
        <span className="font-mono text-xs text-muted-foreground">{title}</span>
      </figcaption>
      <ol className="flex flex-col gap-4 overflow-x-auto p-4 font-mono text-sm">
        {steps.map(({ command, output }, index) => (
          <li key={index} className="flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2">
              <code className="whitespace-pre">
                <span
                  aria-hidden="true"
                  className="text-primary-text select-none"
                >
                  ${' '}
                </span>
                {command}
              </code>
              <CopyButton text={command} label={`Copy ${command}`} />
            </div>
            {output && (
              <pre className="whitespace-pre text-muted-foreground">
                {output}
              </pre>
            )}
          </li>
        ))}
      </ol>
    </figure>
  )
}

export default Terminal
