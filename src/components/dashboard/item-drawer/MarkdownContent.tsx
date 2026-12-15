'use client'

import React from 'react'
import dynamic from 'next/dynamic'
import PlainProse from '@/components/dashboard/item-drawer/PlainProse'
import ProseSkeleton from '@/components/dashboard/item-drawer/ProseSkeleton'

type Props = {
  content: string
  // Under a heading of its own, such as an AI answer's
  isNested?: boolean
}

// Formatting more would freeze the page for seconds
const MAX_MARKDOWN_LENGTH = 200_000

// A failed download shows the Markdown as it was written
const MarkdownView = dynamic(
  () =>
    import('@/components/dashboard/item-drawer/MarkdownView').catch(() => ({
      default: PlainProse,
    })),
  { loading: () => <ProseSkeleton /> },
)

const MarkdownContent = ({ content, isNested }: Props) => {
  return content.length > MAX_MARKDOWN_LENGTH ? (
    <PlainProse content={content} />
  ) : (
    <MarkdownView content={content} isNested={isNested} />
  )
}

export default MarkdownContent
