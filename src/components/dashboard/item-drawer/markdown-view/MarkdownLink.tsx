import React from 'react'
import type { ExtraProps } from 'react-markdown'
import { isWebUrl } from '@/lib/safe-url'

type Props = React.ComponentProps<'a'> & ExtraProps

type LinkNode = NonNullable<ExtraProps['node']>

const textOf = (node: LinkNode['children'][number]): string => {
  if (node.type === 'text') return node.value
  if (node.type !== 'element') return ''
  if (node.tagName === 'img') return String(node.properties.alt ?? '')

  return node.children.map(textOf).join('')
}

const MarkdownLink = ({ node, href, children }: Props) => {
  if (!href || !isWebUrl(href)) return <>{children}</>

  // An image is shown as a link too, and a link can't hold another
  const hasImage = node?.children.some(
    (child) => child.type === 'element' && child.tagName === 'img',
  )
  const label = hasImage ? node?.children.map(textOf).join('').trim() : children

  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {label || href}
    </a>
  )
}

export default MarkdownLink
