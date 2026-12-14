import React from 'react'
import Markdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import MarkdownCode from '@/components/dashboard/item-drawer/markdown-view/MarkdownCode'
import MarkdownImage from '@/components/dashboard/item-drawer/markdown-view/MarkdownImage'
import MarkdownLink from '@/components/dashboard/item-drawer/markdown-view/MarkdownLink'
import MarkdownTable from '@/components/dashboard/item-drawer/markdown-view/MarkdownTable'

type Props = {
  content: string
}

const COMPONENTS: Components = {
  // The drawer's title is an h2, so the content starts at h3
  h1: 'h3',
  h2: 'h4',
  h3: 'h5',
  h4: 'h6',
  h5: 'h6',
  a: MarkdownLink,
  img: MarkdownImage,
  pre: MarkdownCode,
  table: MarkdownTable,
}

const MarkdownView = ({ content }: Props) => {
  return (
    <div className="prose max-w-none shrink-0 text-base wrap-anywhere dark:prose-invert prose-headings:font-semibold prose-headings:text-foreground prose-h3:text-xl prose-h4:text-lg prose-code:before:content-none prose-code:after:content-none [&_.contains-task-list]:list-none [&_.contains-task-list]:pl-0">
      <Markdown remarkPlugins={[remarkGfm]} components={COMPONENTS}>
        {content}
      </Markdown>
    </div>
  )
}

export default MarkdownView
