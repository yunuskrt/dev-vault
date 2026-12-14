'use client'

import React from 'react'
import type { DashboardItem } from '@/types/dashboard'
import CodeBlock from '@/components/dashboard/item-drawer/CodeBlock'
import FileView from '@/components/dashboard/item-drawer/FileView'
import ImageView from '@/components/dashboard/item-drawer/ImageView'
import ItemMessage from '@/components/dashboard/item-drawer/ItemMessage'
import LinkView from '@/components/dashboard/item-drawer/LinkView'
import MarkdownContent from '@/components/dashboard/item-drawer/MarkdownContent'

type Props = {
  item: DashboardItem
}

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
      return item.content.trim() ? (
        <MarkdownContent content={item.content} />
      ) : (
        <ItemMessage>This item is empty.</ItemMessage>
      )
  }
}

export default ItemContent
