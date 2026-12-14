'use client'

import React from 'react'
import dynamic from 'next/dynamic'
import PlainProse from '@/components/dashboard/item-drawer/PlainProse'
import ProseSkeleton from '@/components/dashboard/item-drawer/ProseSkeleton'

type Props = {
  content: string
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

const MarkdownContent = ({ content }: Props) => {
  return content.length > MAX_MARKDOWN_LENGTH ? (
    <PlainProse content={content} />
  ) : (
    <MarkdownView content={content} />
  )
}

export default MarkdownContent
