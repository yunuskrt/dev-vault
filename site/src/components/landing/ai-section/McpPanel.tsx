import React from 'react'
import { MessageSquare } from 'lucide-react'

import ChatMessage from '@/components/landing/ai-section/mcp-panel/ChatMessage'
import ToolCall from '@/components/landing/ai-section/mcp-panel/ToolCall'

type Props = {}

// The tool names and the saved message are the server's: src/mcp/
const SAVED =
  'Saved the snippet "useThrottle hook" as `usethrottle-hook`. It is not committed yet: the user commits it, unless the vault commits on its own.'

const McpPanel = ({}: Props) => {
  return (
    <figure className="flex min-w-0 flex-col gap-3">
      <div className="overflow-hidden rounded-xl border bg-card">
        <p className="flex h-10 items-center gap-2 border-b px-4 text-xs text-muted-foreground">
          <MessageSquare aria-hidden="true" className="size-3.5" />
          AI tool
        </p>
        <ol className="flex flex-col gap-3 p-4">
          <ChatMessage from="You">
            Find my debounce hook and save a throttle version beside it.
          </ChatMessage>
          <ToolCall
            name="search_items"
            input={'{ "query": "debounce" }'}
            result="useDebounce hook · snippet · react, hooks, typescript"
          />
          <ToolCall
            name="get_item"
            input={'{ "id": "use-debounce-hook" }'}
            result="The whole snippet, and its revision"
          />
          <ToolCall
            name="create_item"
            input={
              '{ "type": "snippet", "title": "useThrottle hook",\n  "language": "typescript", "content": "…",\n  "collectionIds": ["react-patterns"] }'
            }
            result={SAVED}
          />
          <ChatMessage from="AI tool">
            I saved useThrottle hook in React Patterns. Review it in DevVault,
            then commit it.
          </ChatMessage>
        </ol>
      </div>
      <figcaption className="text-sm text-muted-foreground">
        A drawing of an AI tool at work. The tool names and the saved message
        are DevVault&apos;s own.
      </figcaption>
    </figure>
  )
}

export default McpPanel
