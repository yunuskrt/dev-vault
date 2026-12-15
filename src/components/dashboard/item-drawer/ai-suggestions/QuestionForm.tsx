'use client'

import React, { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { TOUCH_SIZE } from '@/lib/touch'
import { cn } from '@/lib/utils'
import { AI_QUESTION_LIMIT } from '@/types/ai'

type Props = {
  fieldId: string
  sendId: string
  isRunning: boolean
  onSend: (question: string) => void
}

const QuestionForm = ({ fieldId, sendId, isRunning, onSend }: Props) => {
  const [text, setText] = useState('')
  const question = text.trim()
  // A longer paste is cut there by the browser, without a word
  const isFull = text.length >= AI_QUESTION_LIMIT
  const canSend = question !== '' && !isRunning

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        if (canSend) onSend(question)
      }}
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <Input
          id={fieldId}
          aria-label="Question about this item"
          placeholder="Ask about this item"
          autoComplete="off"
          enterKeyHint="send"
          className={TOUCH_SIZE}
          maxLength={AI_QUESTION_LIMIT}
          disabled={isRunning}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <Button
          type="submit"
          id={sendId}
          size="sm"
          className={TOUCH_SIZE}
          disabled={!canSend}
        >
          Ask
        </Button>
      </div>
      <p
        role="status"
        className={cn('text-sm text-muted-foreground', !isFull && 'sr-only')}
      >
        {isFull && `At most ${AI_QUESTION_LIMIT} characters.`}
      </p>
    </form>
  )
}

export default QuestionForm
