'use client'

import React, { useRef, useState } from 'react'
import { Copy, LoaderCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useShowOnArrival } from '@/hooks/useShowOnArrival'
import { useSuggestionSave } from '@/hooks/useSuggestionSave'
import { copyText } from '@/lib/copy-text'
import { TOUCH_SIZE } from '@/lib/touch'
import type { DashboardItem } from '@/types/dashboard'
import SaveStatus from '@/components/dashboard/ai-suggestions/SaveStatus'

type Props = {
  item: DashboardItem
  original: string
  optimized: string
  onKeep: () => void
  onSaved: () => void
}

type Version = 'optimized' | 'original'

const isVersion = (value: string): value is Version =>
  value === 'optimized' || value === 'original'

// Scrolls inside its box, so the buttons below stay within reach
const TEXT_CLASS =
  'max-h-[40dvh] overflow-y-auto rounded-md border border-border bg-background/50 p-3 wrap-anywhere whitespace-pre-wrap focus-visible:ring-[3px] focus-visible:ring-ring/50'

const PromptComparison = ({
  item,
  original,
  optimized,
  onKeep,
  onSaved,
}: Props) => {
  const [version, setVersion] = useState<Version>('optimized')
  const { isSaving, error, save } = useSuggestionSave(item)
  const ref = useRef<HTMLDivElement>(null)
  useShowOnArrival(ref)

  return (
    <div ref={ref} className="flex min-w-0 scroll-m-4 flex-col gap-3">
      <Tabs
        value={version}
        onValueChange={(next) => {
          if (isVersion(next)) setVersion(next)
        }}
        className="min-w-0 gap-2"
      >
        <TabsList
          aria-label="Prompt version"
          className="pointer-coarse:group-data-horizontal/tabs:h-13"
        >
          <TabsTrigger value="optimized" className="px-3">
            Optimized
          </TabsTrigger>
          <TabsTrigger value="original" className="px-3">
            Original
          </TabsTrigger>
        </TabsList>
        {/* An answer is untrusted text, so only ever a text node */}
        <TabsContent value="optimized" className={TEXT_CLASS}>
          {optimized}
        </TabsContent>
        <TabsContent value="original" className={TEXT_CLASS}>
          {original}
        </TabsContent>
      </Tabs>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Button
          type="button"
          size="sm"
          className={TOUCH_SIZE}
          disabled={isSaving}
          onClick={() => save({ content: optimized }, onSaved)}
        >
          {isSaving && <LoaderCircle className="animate-spin" />}
          Use this
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className={TOUCH_SIZE}
          disabled={isSaving}
          onClick={onKeep}
        >
          Keep original
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className={TOUCH_SIZE}
          disabled={isSaving}
          aria-label={`Copy ${version} prompt`}
          onClick={() =>
            copyText(version === 'optimized' ? optimized : original)
          }
        >
          <Copy />
          Copy
        </Button>
        <SaveStatus isSaving={isSaving} error={error} />
      </div>
    </div>
  )
}

export default PromptComparison
