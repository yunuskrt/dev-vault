import React from 'react'

import CopyButton from '@/components/code/CopyButton'

type Props = {}

// Each command's line in the README: Commands
const COMMANDS = [
  {
    command: 'devvault init',
    text: 'Sets up a vault: create one, use a folder, or clone it.',
  },
  {
    command: 'devvault start',
    text: 'Runs the app at http://127.0.0.1:3000 until you press Ctrl+C.',
  },
  {
    command: 'devvault sync',
    text: "Commits DevVault's changes, then pulls and pushes them.",
  },
  { command: 'devvault vaults', text: 'Lists the vaults on this computer.' },
  {
    command: 'devvault use <vault>',
    text: 'Opens another vault from the list, by its name or its folder.',
  },
  {
    command: 'devvault forget <vault>',
    text: 'Takes a vault off the list. Its folder and history stay.',
  },
  {
    command: 'devvault mcp',
    text: 'Lets AI tools use your vault. Your AI tool starts it, not you.',
  },
]

const CommandList = ({}: Props) => {
  return (
    <dl className="flex flex-col divide-y rounded-xl border bg-card">
      {COMMANDS.map(({ command, text }) => (
        <div
          key={command}
          className="flex items-start justify-between gap-3 px-4 py-3"
        >
          <div className="flex min-w-0 flex-col gap-1">
            <dt className="font-mono text-sm break-words">{command}</dt>
            <dd className="text-sm text-muted-foreground">{text}</dd>
          </div>
          <CopyButton text={command} label={`Copy ${command}`} />
        </div>
      ))}
    </dl>
  )
}

export default CommandList
