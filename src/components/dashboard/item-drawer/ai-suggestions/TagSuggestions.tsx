'use client'

import React, { useRef, useState } from 'react'
import { LoaderCircle, Save } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useFocusLater } from '@/hooks/useFocusLater'
import { useSuggestionSave } from '@/hooks/useSuggestionSave'
import { mergeTags } from '@/lib/ai-item'
import { TOUCH_SIZE } from '@/lib/touch'
import { cn } from '@/lib/utils'
import type { DashboardItem } from '@/types/dashboard'
import TagChip from '@/components/dashboard/item-drawer/ai-suggestions/tag-suggestions/TagChip'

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
  const [rejected, setRejected] = useState<string[]>([])
  const { isSaving, error, save } = useSuggestionSave(item)
  const focusLater = useFocusLater(useRef<string | null>(null))

  const shown = tags.filter((tag) => !rejected.includes(tag))
  // By the place in the answer, which a rejected chip doesn't change
  const acceptId = (tag: string) => `${idPrefix}-tag-${tags.indexOf(tag)}`

  const toggle = (tag: string) =>
    setAccepted((current) =>
      current.includes(tag)
        ? current.filter((entry) => entry !== tag)
        : [...current, tag],
    )

  const reject = (tag: string) => {
    const index = shown.indexOf(tag)
    const next = shown[index + 1] ?? shown[index - 1]
    if (!next) return onEmpty()

    focusLater(acceptId(next))
    setAccepted((current) => current.filter((entry) => entry !== tag))
    setRejected((current) => [...current, tag])
  }

  return (
    <div className="mt-3 flex flex-col gap-3">
      <ul aria-label="Suggested tags" className="flex flex-wrap gap-2">
        {shown.map((tag) => (
          <TagChip
            key={tag}
            tag={tag}
            acceptId={acceptId(tag)}
            isAccepted={accepted.includes(tag)}
            isDisabled={isSaving}
            onToggle={() => toggle(tag)}
            onReject={() => reject(tag)}
          />
        ))}
      </ul>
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
