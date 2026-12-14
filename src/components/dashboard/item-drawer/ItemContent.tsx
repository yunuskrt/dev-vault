'use client'

import React from 'react'
import dynamic from 'next/dynamic'
import type { DashboardItem } from '@/types/dashboard'
import CodeBlock from '@/components/dashboard/item-drawer/CodeBlock'
import FileView from '@/components/dashboard/item-drawer/FileView'
import ImageView from '@/components/dashboard/item-drawer/ImageView'
import ItemMessage from '@/components/dashboard/item-drawer/ItemMessage'
import LinkView from '@/components/dashboard/item-drawer/LinkView'
import PlainProse from '@/components/dashboard/item-drawer/PlainProse'
import ProseSkeleton from '@/components/dashboard/item-drawer/ProseSkeleton'

type Props = {
  item: DashboardItem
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

const ItemContent = ({ item }: Props) => {
  switch (item.type) {
    case 'url':
      return <LinkView url={item.url} />
    case 'image':
      return (
        <ImageView
          // A new image starts loading again
          key={item.id}
          url={item.assetUrl}
          fileName={item.fileName}
          alt={item.description || item.title}
        />
      )
    case 'file':
      return (
        <FileView
          fileName={item.fileName}
          content={item.content}
          language={item.language}
          isMissing={item.assetUrl === null}
        />
      )
    case 'snippet':
    case 'command':
      return item.content.trim() ? (
        <CodeBlock code={item.content} language={item.language} />
      ) : (
        <ItemMessage>This item is empty.</ItemMessage>
      )
    case 'prompt':
    case 'note':
      if (!item.content.trim()) {
        return <ItemMessage>This item is empty.</ItemMessage>
      }

      return item.content.length > MAX_MARKDOWN_LENGTH ? (
        <PlainProse content={item.content} />
      ) : (
        <MarkdownView content={item.content} />
      )
  }
}

export default ItemContent
