'use client'

import React from 'react'
import { useTextFile } from '@/hooks/useTextFile'
import { languageForFile } from '@/lib/languages'
import CodeBlock from '@/components/dashboard/item-drawer/CodeBlock'
import ItemMessage from '@/components/dashboard/item-drawer/ItemMessage'
import ProseSkeleton from '@/components/dashboard/item-drawer/ProseSkeleton'

type Props = {
  url: string
  fileName: string
  // Shown when the file turns out not to be text
  fallback: React.ReactNode
}

const TextPreview = ({ url, fileName, fallback }: Props) => {
  const file = useTextFile(url)

  if (!file) return <ProseSkeleton />
  if (file.status === 'binary') return fallback
  if (file.status === 'failed') return <ItemMessage>{file.error}</ItemMessage>
  if (!file.text.trim()) return <ItemMessage>This file is empty.</ItemMessage>

  return <CodeBlock code={file.text} language={languageForFile(fileName)} />
}

export default TextPreview
