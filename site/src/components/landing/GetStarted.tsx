import React from 'react'

import CodeBlock from '@/components/code/CodeBlock'
import DocsAndGitHub from '@/components/showcase/DocsAndGitHub'
import Section from '@/components/showcase/Section'
import { topicHref } from '@/lib/docs'
import { INSTALL_COMMAND } from '@/lib/links'

type Props = {}

const STEPS = [
  { title: 'Install', command: INSTALL_COMMAND },
  { title: 'Set up a vault', command: 'devvault init' },
  { title: 'Start the app', command: 'devvault start' },
]

const GetStarted = ({}: Props) => {
  return (
    <Section
      id="start"
      label="Get started"
      heading="Three commands to start"
      lead="You need Node.js 22.12 or newer, and Git with your name and email set."
    >
      <ol className="grid gap-6 lg:grid-cols-3">
        {STEPS.map(({ title, command }, index) => (
          <li key={command} className="flex min-w-0 flex-col gap-3">
            <h3 className="flex items-center gap-2 font-medium">
              <span
                aria-hidden="true"
                className="flex size-6 items-center justify-center rounded-full border font-mono text-xs text-primary-text"
              >
                {index + 1}
              </span>
              {title}
            </h3>
            <CodeBlock code={command} isShell />
          </li>
        ))}
      </ol>
      <DocsAndGitHub
        docsHref={topicHref('install')}
        docsLabel="Read the install guide"
      />
    </Section>
  )
}

export default GetStarted
