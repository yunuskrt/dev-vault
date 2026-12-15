'use client'

import React, { useRef, useState } from 'react'
import { useFocusLater } from '@/hooks/useFocusLater'
import TagChip from '@/components/dashboard/ai-suggestions/tag-chip-list/TagChip'

type Props = {
  // The answer, in its order
  tags: string[]
  idPrefix: string
  // The chips turned on, to save later. Left out, Accept takes the tag
  accepted?: string[]
  isDisabled?: boolean
  onAccept: (tag: string) => void
  onReject?: (tag: string) => void
  // The last chip went away
  onEmpty: () => void
}

const TagChipList = ({
  tags,
  idPrefix,
  accepted,
  isDisabled,
  onAccept,
  onReject,
  onEmpty,
}: Props) => {
  const [gone, setGone] = useState<string[]>([])
  const focusLater = useFocusLater(useRef<string | null>(null))
  const isToggle = accepted !== undefined

  const shown = tags.filter((tag) => !gone.includes(tag))
  // By the place in the answer, which a chip going away doesn't change
  const acceptId = (tag: string) => `${idPrefix}-tag-${tags.indexOf(tag)}`

  // The focus was on the chip, so it moves to the next one
  const remove = (tag: string) => {
    const index = shown.indexOf(tag)
    const next = shown[index + 1] ?? shown[index - 1]
    if (!next) return onEmpty()

    focusLater(acceptId(next))
    setGone((current) => [...current, tag])
  }

  return (
    <ul aria-label="Suggested tags" className="flex flex-wrap gap-2">
      {shown.map((tag) => (
        <TagChip
          key={tag}
          tag={tag}
          acceptId={acceptId(tag)}
          isAccepted={isToggle ? accepted.includes(tag) : undefined}
          isDisabled={isDisabled}
          onToggle={() => {
            onAccept(tag)
            if (!isToggle) remove(tag)
          }}
          onReject={() => {
            onReject?.(tag)
            remove(tag)
          }}
        />
      ))}
    </ul>
  )
}

export default TagChipList
