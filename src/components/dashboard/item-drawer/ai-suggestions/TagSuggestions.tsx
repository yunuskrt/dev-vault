'use client'

import React, { useState } from 'react'
import { LoaderCircle, Save } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useSuggestionSave } from '@/hooks/useSuggestionSave'
import { mergeTags } from '@/lib/ai-item'
import { TOUCH_SIZE } from '@/lib/touch'
import { cn } from '@/lib/utils'
import type { DashboardItem } from '@/types/dashboard'
import TagChipList from '@/components/dashboard/ai-suggestions/TagChipList'

type Props = {
  item: DashboardItem
  tags: string[]
  idPrefix: string
  // The last chip was rejected
  onEmpty: () => void
  onSaved: () => void
}

const TagSuggestions = ({ item, tags, idPrefix, onEmpty, onSaved }: Props) => {
  const [accepted, setAccepted] = useState<string[]>([])
  const { isSaving, error, save } = useSuggestionSave(item)

  const toggle = (tag: string) =>
    setAccepted((current) =>
      current.includes(tag)
        ? current.filter((entry) => entry !== tag)
        : [...current, tag],
    )

  return (
    <div className="flex flex-col gap-3">
      <TagChipList
        tags={tags}
        idPrefix={idPrefix}
        accepted={accepted}
        isDisabled={isSaving}
        onAccept={toggle}
        onReject={(tag) =>
          setAccepted((current) => current.filter((entry) => entry !== tag))
        }
        onEmpty={onEmpty}
      />
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {accepted.length > 0 && (
          <Button
            size="sm"
            className={TOUCH_SIZE}
            disabled={isSaving}
            onClick={() =>
              save({ tags: mergeTags(item.tags, accepted) }, onSaved)
            }
          >
            {isSaving ? <LoaderCircle className="animate-spin" /> : <Save />}
            Save tags ({accepted.length})
          </Button>
        )}
        <p
          role="status"
          className={cn(
            'text-sm wrap-anywhere',
            error ? 'text-destructive' : 'text-muted-foreground',
          )}
        >
          {isSaving ? 'Saving…' : error}
        </p>
      </div>
    </div>
  )
}

export default TagSuggestions
