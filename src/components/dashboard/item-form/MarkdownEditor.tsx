'use client'

import React, { useLayoutEffect, useRef, useState } from 'react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import type { FieldAria } from '@/lib/field-aria'
import MarkdownContent from '@/components/dashboard/item-drawer/MarkdownContent'

type Props = {
  id: string
  value: string
  isReadOnly: boolean
  aria: FieldAria
  onChange: (value: string) => void
}

type View = 'write' | 'preview'

type TextPosition = {
  start: number
  end: number
  scrollTop: number
}

const isView = (value: string): value is View =>
  value === 'write' || value === 'preview'

const MarkdownEditor = ({ id, value, isReadOnly, aria, onChange }: Props) => {
  const [view, setView] = useState<View>('write')
  // The text box's height, so Preview takes the same room
  const [height, setHeight] = useState<number | null>(null)
  const textarea = useRef<HTMLTextAreaElement>(null)
  const position = useRef<TextPosition | null>(null)

  // Hidden text boxes lose their scroll position in some browsers
  useLayoutEffect(() => {
    const box = textarea.current
    if (view !== 'write' || !box || !position.current) return

    box.setSelectionRange(position.current.start, position.current.end)
    box.scrollTop = position.current.scrollTop
    position.current = null
  }, [view])

  const changeView = (next: string) => {
    if (!isView(next)) return

    const box = textarea.current
    if (next === 'preview' && box) {
      position.current = {
        start: box.selectionStart,
        end: box.selectionEnd,
        scrollTop: box.scrollTop,
      }
      setHeight(box.offsetHeight)
    }

    setView(next)
  }

  return (
    <Tabs value={view} onValueChange={changeView} className="gap-2">
      <TabsList
        aria-label="Content view"
        className="pointer-coarse:group-data-horizontal/tabs:h-13"
      >
        <TabsTrigger value="write">Write</TabsTrigger>
        <TabsTrigger value="preview">Preview</TabsTrigger>
      </TabsList>
      {/* Kept in the page, so the cursor and undo survive Preview */}
      <TabsContent
        value="write"
        forceMount
        className="data-[state=inactive]:hidden"
      >
        <Textarea
          ref={textarea}
          id={id}
          value={value}
          readOnly={isReadOnly}
          onChange={(event) => onChange(event.target.value)}
          rows={8}
          className="max-h-100 min-h-40"
          {...aria}
        />
      </TabsContent>
      <TabsContent value="preview">
        <div
          // The text box's height is known only once it has been drawn
          style={height ? { height } : undefined}
          className="min-h-40 overflow-y-auto rounded-lg border border-input p-3"
        >
          {value.trim() ? (
            <MarkdownContent content={value} />
          ) : (
            <p className="text-sm text-muted-foreground">
              Nothing to preview yet.
            </p>
          )}
        </div>
      </TabsContent>
    </Tabs>
  )
}

export default MarkdownEditor
