'use client'

import React, { useId, useState } from 'react'
import { ChevronDown } from 'lucide-react'

import TopicList from '@/components/docs/TopicList'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

type Props = {}

const TopicsMenu = ({}: Props) => {
  const [isOpen, setIsOpen] = useState(false)
  const listId = useId()

  return (
    <nav aria-label="Docs" className="mb-6 md:hidden">
      <Button
        variant="outline"
        aria-expanded={isOpen}
        aria-controls={listId}
        onClick={() => setIsOpen((wasOpen) => !wasOpen)}
        className="w-full justify-between"
      >
        Topics
        <ChevronDown
          aria-hidden="true"
          className={cn('transition-transform', isOpen && 'rotate-180')}
        />
      </Button>
      <div id={listId} hidden={!isOpen} className="mt-2 rounded-lg border p-1">
        <TopicList onChoose={() => setIsOpen(false)} />
      </div>
    </nav>
  )
}

export default TopicsMenu
