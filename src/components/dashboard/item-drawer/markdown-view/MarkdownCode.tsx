import React, { isValidElement } from 'react'
import CodeBlock from '@/components/dashboard/item-drawer/CodeBlock'

type Props = {
  children?: React.ReactNode
}

type CodeProps = {
  className?: string
  children?: React.ReactNode
}

// Markdown puts a `<code>` with the language in its class in each `<pre>`
const MarkdownCode = ({ children }: Props) => {
  if (!isValidElement<CodeProps>(children)) return <pre>{children}</pre>

  const { className, children: code } = children.props
  const language = /language-(\S+)/.exec(className ?? '')?.[1]

  return (
    <div className="my-5">
      <CodeBlock
        code={String(code ?? '').replace(/\n$/, '')}
        language={language}
      />
    </div>
  )
}

export default MarkdownCode
