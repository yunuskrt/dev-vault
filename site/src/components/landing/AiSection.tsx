import React from 'react'
import Link from 'next/link'
import {
  CircleCheck,
  GitCommitHorizontal,
  KeyRound,
  MousePointerClick,
} from 'lucide-react'

import aiExplain from '@/assets/screenshots/ai-explain.png'
import aiOptimize from '@/assets/screenshots/ai-optimize.png'
import aiSuggestions from '@/assets/screenshots/ai-suggestions.png'
import CodeBlock from '@/components/code/CodeBlock'
import AiFeature from '@/components/landing/ai-section/AiFeature'
import McpPanel from '@/components/landing/ai-section/McpPanel'
import PointList from '@/components/showcase/PointList'
import Section from '@/components/showcase/Section'
import { Button } from '@/components/ui/button'
import { topicHref } from '@/lib/docs'
import type { Point } from '@/types/point'

type Props = {}

const CLAUDE_CODE_SETUP = 'claude mcp add --scope user devvault -- devvault mcp'

const TRUST: readonly Point[] = [
  {
    icon: KeyRound,
    title: 'Your own key',
    text: 'The app uses your OpenAI key, and OpenAI bills you. DevVault never shows it or puts it in your vault.',
  },
  {
    icon: MousePointerClick,
    title: 'Sent only when you click',
    text: 'Only the item you chose is sent. Suggest tags also sends the names of up to 200 of your tags.',
  },
  {
    icon: CircleCheck,
    title: 'Nothing saved until you accept',
    text: 'Every suggestion waits for you. Take it, or keep what you had.',
  },
  {
    icon: GitCommitHorizontal,
    title: 'You commit what a tool saves',
    text: "An AI tool's changes wait in your vault until you review and commit them, unless the vault commits on its own.",
  },
]

const AiSection = ({}: Props) => {
  return (
    <Section
      id="ai"
      label="AI"
      heading="AI that works with your vault"
      lead="Your AI tools search and save items through DevVault. In the app, AI suggests, explains and improves, with your own key. Everything else works without one."
    >
      <div className="grid items-start gap-10 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-5">
          <h3 className="text-xl font-semibold">AI tools use your vault</h3>
          <p className="text-muted-foreground">
            <code className="font-mono text-foreground">devvault mcp</code> lets
            AI tools on your computer search, read and save your items. It needs
            no key.
          </p>
          <p className="text-muted-foreground">
            An AI tool can save, edit or delete an item, and make or rename a
            collection. It can&apos;t commit, sync or upload files.
          </p>
          <p className="text-muted-foreground">Add it to Claude Code:</p>
          <CodeBlock code={CLAUDE_CODE_SETUP} isShell />
          <p className="text-sm text-muted-foreground">
            Claude Desktop and Cursor take a few lines of JSON instead, which
            the docs show. They aren&apos;t tested with DevVault yet.
          </p>
          <div>
            <Button asChild variant="outline" size="lg">
              <Link href={topicHref('mcp')}>Set up other AI tools</Link>
            </Button>
          </div>
        </div>
        <McpPanel />
      </div>

      <div className="flex flex-col gap-8">
        <div className="flex max-w-2xl flex-col gap-2">
          <h3 className="text-xl font-semibold">AI in the app</h3>
          <p className="text-muted-foreground">
            Open an item and choose what you need. <strong>Ask AI</strong>{' '}
            answers one question about it.
          </p>
        </div>
        <ul className="grid gap-10 sm:grid-cols-2 lg:grid-cols-3">
          <AiFeature
            title="Suggest tags and a summary"
            image={aiSuggestions}
            alt="Suggested tags and a suggested summary for the useDebounce hook snippet, each to accept or not"
          >
            <strong>Suggest tags</strong> reuses your vault&apos;s tags where
            they fit. <strong>Summarize</strong> writes a short description.
          </AiFeature>
          <AiFeature
            title="Explain code"
            image={aiExplain}
            alt="A step-by-step explanation of the useDebounce hook snippet"
          >
            <strong>Explain</strong> walks through a snippet or a command, step
            by step.
          </AiFeature>
          <AiFeature
            title="Optimize a prompt"
            image={aiOptimize}
            alt="An optimized version of the Code review assistant prompt, beside a tab with the original"
          >
            <strong>Optimize</strong> writes a clearer prompt. Compare, then
            choose <strong>Use this</strong> or <strong>Keep original</strong>.
          </AiFeature>
        </ul>
      </div>

      <PointList points={TRUST} />
    </Section>
  )
}

export default AiSection
