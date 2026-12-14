import React from 'react'
import { isWebUrl } from '@/lib/safe-url'

type Props = {
  src?: string | Blob
  alt?: string
}

// Never loaded: the site would learn that the note was opened
const MarkdownImage = ({ src, alt }: Props) => {
  const address = typeof src === 'string' ? src : ''
  const label = alt || address

  if (!isWebUrl(address)) return <>{label}</>

  return (
    <a href={address} target="_blank" rel="noopener noreferrer">
      {label}
    </a>
  )
}

export default MarkdownImage
