import React from 'react'
import { ExternalLink } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { isWebUrl } from '@/lib/safe-url'
import ItemMessage from '@/components/dashboard/item-drawer/ItemMessage'

type Props = {
  url: string
}

const LinkView = ({ url }: Props) => {
  return (
    <div className="flex shrink-0 flex-col items-start gap-3">
      <p className="w-full rounded-lg border border-border bg-background/50 p-3 font-mono text-sm wrap-anywhere">
        {url}
      </p>
      {isWebUrl(url) ? (
        <Button asChild size="sm">
          <a href={url} target="_blank" rel="noopener noreferrer">
            <ExternalLink className="size-4" />
            Open link
          </a>
        </Button>
      ) : (
        <ItemMessage>
          This address can&apos;t be opened from here. Only http and https links
          can.
        </ItemMessage>
      )}
    </div>
  )
}

export default LinkView
