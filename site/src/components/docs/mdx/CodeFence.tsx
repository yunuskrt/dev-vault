import React from 'react'

import CodeBlock from '@/components/code/CodeBlock'

type Props = React.ComponentProps<'pre'>

type FenceCode = {
  className?: string
  children?: React.ReactNode
}

// MDX gives a fence as <pre><code class="language-bash">text</code></pre>
const CodeFence = ({ children }: Props) => {
  const code = React.isValidElement<FenceCode>(children)
    ? children.props
    : undefined
  const language = code?.className?.replace(/^language-/, '')
  const text =
    typeof code?.children === 'string' ? code.children.replace(/\n$/, '') : ''

  return (
    <CodeBlock code={text} language={language} isShell={language === 'bash'} />
  )
}

export default CodeFence
