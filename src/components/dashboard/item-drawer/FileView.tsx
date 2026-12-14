import React from 'react'
import CodeBlock from '@/components/dashboard/item-drawer/CodeBlock'
import ItemMessage from '@/components/dashboard/item-drawer/ItemMessage'

type Props = {
  fileName: string
  content?: string
  language?: string
  isMissing: boolean
}

const FileView = ({ fileName, content, language, isMissing }: Props) => {
  const message = isMissing
    ? 'The file is missing from your vault.'
    : 'No preview for this file.'

  return (
    <div className="flex shrink-0 flex-col gap-3">
      <p className="font-mono text-sm wrap-anywhere">{fileName}</p>
      {content?.trim() ? (
        <CodeBlock code={content} language={language} />
      ) : (
        <ItemMessage>{message}</ItemMessage>
      )}
    </div>
  )
}

export default FileView
