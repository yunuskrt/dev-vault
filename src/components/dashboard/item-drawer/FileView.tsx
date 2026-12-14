import React from 'react'
import { previewFor } from '@/lib/text-file'
import type { DashboardItem } from '@/types/dashboard'
import CodeBlock from '@/components/dashboard/item-drawer/CodeBlock'
import ItemMessage from '@/components/dashboard/item-drawer/ItemMessage'
import TextPreview from '@/components/dashboard/item-drawer/file-view/TextPreview'

type Props = {
  item: Extract<DashboardItem, { type: 'file' }>
}

const FileView = ({ item }: Props) => {
  const { fileName, assetUrl, fileSize, sizeLabel, content, language } = item

  // The text in the item's own `.md`, which only a hand-written one has
  const fallback = content?.trim() ? (
    <CodeBlock code={content} language={language} />
  ) : (
    <ItemMessage>
      {assetUrl
        ? 'No preview for this file.'
        : 'The file is missing from your vault.'}
    </ItemMessage>
  )

  const renderPreview = () => {
    if (assetUrl === null || fileSize === null) return fallback

    switch (previewFor(fileName, fileSize)) {
      case 'none':
        return fallback
      case 'too-long':
        return <ItemMessage>Too long to preview.</ItemMessage>
      case 'maybe-text':
        return (
          <TextPreview
            // Another file starts loading again
            key={assetUrl}
            url={assetUrl}
            fileName={fileName}
            fallback={fallback}
          />
        )
    }
  }

  return (
    <div className="flex shrink-0 flex-col gap-3">
      <p className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-mono wrap-anywhere">{fileName}</span>
        {sizeLabel && (
          <span className="shrink-0 text-muted-foreground">{sizeLabel}</span>
        )}
      </p>
      {renderPreview()}
    </div>
  )
}

export default FileView
