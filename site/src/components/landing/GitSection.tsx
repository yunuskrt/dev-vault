import React from 'react'
import { Check } from 'lucide-react'

import gitChanges from '@/assets/screenshots/git-changes.png'
import gitConflict from '@/assets/screenshots/git-conflict.png'
import CodeBlock from '@/components/code/CodeBlock'
import Screenshot from '@/components/showcase/Screenshot'
import Section from '@/components/showcase/Section'

type Props = {}

const CLONE_COMMAND = 'devvault init ~/devvault --clone <address>'

// The README's example item: Your vault
const ITEM_FILE = `---
id: list-open-ports
title: List open ports
type: command
collections: [devops-commands]
tags: [network, macos]
language: bash
favorite: true
createdAt: 2026-08-01T12:00:00Z
updatedAt: 2026-08-01T12:00:00Z
---

lsof -iTCP -sTCP:LISTEN -n -P`

const POINTS: readonly React.ReactNode[] = [
  <>
    <strong>Commit</strong> and <strong>Sync</strong> in the app, or run{' '}
    <code className="font-mono text-foreground">devvault sync</code>.
  </>,
  <>
    A file changed on both sides? Choose <strong>Keep mine</strong> or{' '}
    <strong>Keep theirs</strong>.
  </>,
  <>
    Add, change or remove a remote in <strong>Settings</strong>, such as a
    repository on GitHub or GitLab.
  </>,
  <>
    DevVault uses the Git login your computer already has. It never asks for a
    password.
  </>,
  <>
    Set{' '}
    <code className="font-mono text-foreground">
      &quot;autoCommit&quot;: true
    </code>{' '}
    to commit 5 seconds after your last change. It never pushes.
  </>,
  <>Read and edit the files with any editor, and keep them without DevVault.</>,
]

const GitSection = ({}: Props) => {
  return (
    <Section
      id="git"
      label="Git"
      heading="Your vault is a Git repository"
      lead="Each item is a Markdown file. Git keeps its history and carries it between your computers."
    >
      <div className="grid items-start gap-10 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-6">
          <ul className="flex flex-col gap-3">
            {POINTS.map((point, index) => (
              <li key={index} className="flex gap-3 text-muted-foreground">
                <Check
                  aria-hidden="true"
                  className="mt-1 size-4 shrink-0 text-primary-text"
                />
                <span>{point}</span>
              </li>
            ))}
          </ul>
          <div className="flex flex-col gap-3">
            <h3 className="font-medium">On another computer</h3>
            <CodeBlock code={CLONE_COMMAND} isShell />
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-3">
          <h3 className="font-medium">An item is a Markdown file</h3>
          <CodeBlock code={ITEM_FILE} language="markdown" />
        </div>
      </div>
      <div className="grid items-start gap-6 md:grid-cols-[minmax(0,3fr)_minmax(0,8fr)]">
        <Screenshot
          image={gitChanges}
          alt="The foot of the sidebar: the main branch, with 2 uncommitted changes"
          crop="sidebar-foot"
        />
        <Screenshot
          image={gitConflict}
          alt="The Resolve conflicts dialog: one note changed on both sides, with Keep mine and Keep theirs"
          crop="dialog"
        />
      </div>
    </Section>
  )
}

export default GitSection
