import React from 'react'

import CommandList from '@/components/landing/commands-section/CommandList'
import Section from '@/components/showcase/Section'
import Terminal from '@/components/showcase/Terminal'
import type { TerminalStep } from '@/types/terminal'

type Props = {}

// From a real run on a throwaway vault, with its home folder written as ~
const STEPS: readonly TerminalStep[] = [
  {
    command: 'devvault init ~/devvault --remote <address>',
    output: `✓ Created a vault in ~/devvault
✓ DevVault will use it from now on
✓ Sync will use that repository

Next: start DevVault, and click Sync to push the vault.`,
  },
  {
    command: 'devvault start',
    output: `Vault: ~/devvault
✓ DevVault is running at http://127.0.0.1:3000. Press Ctrl+C to stop.`,
  },
  {
    command: 'devvault sync',
    output: `Vault: ~/devvault
✓ Committed 1 file.
✓ Pushed 1 commit.`,
  },
  {
    command: 'devvault vaults',
    output: `* devvault  ~/devvault
  work      ~/work

* is open. \`devvault use <name>\` opens another.`,
  },
  {
    command: 'devvault use work',
    output: `✓ Opened work: ~/work
A running DevVault shows it on its next page. An AI tool keeps its vault until it starts \`devvault mcp\` again.`,
  },
]

const CommandsSection = ({}: Props) => {
  return (
    <Section
      id="commands"
      label="Commands"
      heading="Everything from the terminal"
      lead="One command sets up a vault, another starts the app. Sync and switch vaults without opening it."
    >
      <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Terminal title="Terminal" steps={STEPS} />
        <div className="flex min-w-0 flex-col gap-4">
          <CommandList />
          <p className="text-sm text-muted-foreground">
            <code className="font-mono text-foreground">
              devvault &lt;command&gt; --help
            </code>{' '}
            shows the options of each command.
          </p>
        </div>
      </div>
    </Section>
  )
}

export default CommandsSection
