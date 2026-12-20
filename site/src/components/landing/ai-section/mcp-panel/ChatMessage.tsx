import React from 'react'

import { cn } from '@/lib/utils'

type Props = {
  from: 'You' | 'AI tool'
  children: React.ReactNode
}

const ChatMessage = ({ from, children }: Props) => {
  const isYou = from === 'You'

  return (
    <li
      className={cn(
        'flex max-w-[85%] flex-col gap-1 rounded-lg px-3 py-2 text-sm',
        isYou ? 'self-end bg-secondary' : 'self-start',
      )}
    >
      <span className="text-xs text-muted-foreground">{from}</span>
      <p>{children}</p>
    </li>
  )
}

export default ChatMessage
