import React from 'react'
import { FolderGit2 } from 'lucide-react'
import RetryButton from '@/components/dashboard/RetryButton'

type Props = {
  // Written for users, without paths or stack traces
  message: string
  // Set, but it doesn't work, such as a disk that was removed
  isPathSet: boolean
}

// Replaces the whole app: an empty sidebar looks like an empty vault
const VaultSetup = ({ message, isPathSet }: Props) => {
  return (
    <main
      tabIndex={-1}
      className="flex min-h-dvh items-center justify-center p-6 outline-none"
    >
      <div className="w-full max-w-lg space-y-6">
        <div className="flex items-center gap-3">
          <span
            className="flex size-10 items-center justify-center rounded-lg bg-primary/10"
            aria-hidden="true"
          >
            <FolderGit2 className="size-5 text-primary" />
          </span>
          <div>
            <h1 className="text-lg font-semibold">
              {isPathSet ? "Can't open your vault" : 'No vault configured'}
            </h1>
            <p className="text-sm text-muted-foreground">
              DevVault reads your knowledge from a Git repository on disk.
            </p>
          </div>
        </div>

        <p className="rounded-lg border border-dashed p-4 text-sm">{message}</p>

        {!isPathSet && (
          <div className="space-y-2">
            <h2 className="text-sm font-medium">Getting started</h2>
            <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
              <li>
                Create a directory for your vault, or clone an existing one.
              </li>
              <li>
                Add{' '}
                <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">
                  DEVVAULT_PATH=/path/to/your/vault
                </code>{' '}
                to{' '}
                <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">
                  .env.local
                </code>{' '}
                in the project root.
              </li>
              <li>
                Run{' '}
                <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">
                  npm run seed
                </code>{' '}
                to populate a new vault with example items, then restart the dev
                server.
              </li>
            </ol>
          </div>
        )}

        <RetryButton />
      </div>
    </main>
  )
}

export default VaultSetup
