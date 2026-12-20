import React from 'react'

import CopyButton from '@/components/code/CopyButton'

type Props = {
  code: string
  language?: string
  isShell?: boolean
}

const CodeBlock = ({ code, language, isShell = false }: Props) => {
  const lines = code.split('\n')
  const shellLabel = lines.length === 1 ? `Copy ${code}` : 'Copy commands'

  return (
    <div className="overflow-hidden rounded-lg border bg-card">
      <div className="flex min-h-10 items-center justify-between gap-2 border-b py-1 pr-1 pl-4">
        <span className="font-mono text-xs text-muted-foreground">
          {language ?? (isShell ? 'bash' : '')}
        </span>
        <CopyButton
          text={code}
          label={isShell ? shellLabel : `Copy ${language ?? 'code'}`}
        />
      </div>
      <pre className="overflow-x-auto px-4 py-3 font-mono text-sm leading-relaxed">
        <code>
          {lines.map((line, index) => (
            <span key={index} className="block">
              {isShell && (
                <span
                  aria-hidden="true"
                  className="text-muted-foreground select-none"
                >
                  ${' '}
                </span>
              )}
              {line}
            </span>
          ))}
        </code>
      </pre>
    </div>
  )
}

export default CodeBlock
