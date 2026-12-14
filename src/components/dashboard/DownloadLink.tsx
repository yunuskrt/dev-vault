import React from 'react'
import { Download } from 'lucide-react'
import { Button } from '@/components/ui/button'

type Props = {
  url: string
  // Named by the item, as a page can hold many of these
  title: string
}

const DownloadLink = ({ url, title }: Props) => {
  return (
    <Button asChild variant="outline" size="sm">
      <a href={url} download aria-label={`Download ${title}`}>
        <Download />
        <span className="hidden sm:inline">Download</span>
      </a>
    </Button>
  )
}

export default DownloadLink
