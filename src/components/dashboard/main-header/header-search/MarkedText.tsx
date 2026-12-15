import React from 'react'
import { markedParts } from '@/lib/search/marks'
import type { TextRange } from '@/types/search'

type Props = {
  text: string
  ranges: readonly TextRange[]
}

const MarkedText = ({ text, ranges }: Props) => {
  return (
    <>
      {markedParts(text, ranges).map((part, index) =>
        part.isMarked ? (
          <mark
            key={index}
            className="rounded-sm bg-primary/25 text-foreground"
          >
            {part.text}
          </mark>
        ) : (
          <React.Fragment key={index}>{part.text}</React.Fragment>
        ),
      )}
    </>
  )
}

export default MarkedText
