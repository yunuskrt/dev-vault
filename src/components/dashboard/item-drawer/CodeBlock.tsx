'use client'

import React, { Fragment, useEffect, useState } from 'react'
import { useEditorSettings } from '@/hooks/useEditorSettings'
import { toFontSize } from '@/lib/editor-settings'
import { cn } from '@/lib/utils'
import { highlightCode, type CodeLine } from '@/lib/highlighter'
import CopyButton from '@/components/dashboard/CopyButton'

type Props = {
  code: string
  language?: string
}

type Highlighted = {
  code: string
  language: string
  lines: CodeLine[] | null
}

const CodeBlock = ({ code, language = 'text' }: Props) => {
  const { fontSize, tabSize, wrapsLines, theme } = useEditorSettings().settings
  const [highlighted, setHighlighted] = useState<Highlighted | null>(null)

  useEffect(() => {
    let isCurrent = true

    const apply = (lines: CodeLine[] | null) => {
      if (isCurrent) setHighlighted({ code, language, lines })
    }

    highlightCode(code, language, theme)
      .then(apply)
      // Without colours the code is still readable
      .catch(() => apply(null))

    return () => {
      isCurrent = false
    }
  }, [code, language, theme])

  // Never the last item's, but the last theme's until the next one is in
  const lines =
    highlighted?.code === code && highlighted.language === language
      ? highlighted.lines
      : null

  return (
    <div className="not-prose shrink-0 overflow-hidden rounded-lg border border-border bg-background/50">
      <div className="flex items-center justify-between gap-3 border-b border-border px-3 py-1.5">
        <span className="min-w-0 truncate font-mono text-xs text-muted-foreground">
          {language}
        </span>
        <CopyButton text={code} label="code" />
      </div>
      <pre
        style={{ fontSize: toFontSize(fontSize), tabSize }}
        className={cn(
          'overflow-x-auto p-3 font-mono text-sm',
          wrapsLines && 'wrap-anywhere whitespace-pre-wrap',
        )}
      >
        <code>
          {lines
            ? lines.map((line, index) => (
                <Fragment key={index}>
                  {index > 0 && '\n'}
                  {line.map(({ text, style }, position) => (
                    <span
                      key={position}
                      className="text-(--shiki-light) dark:text-(--shiki-dark)"
                      style={style}
                    >
                      {text}
                    </span>
                  ))}
                </Fragment>
              ))
            : code}
        </code>
      </pre>
    </div>
  )
}

export default CodeBlock
