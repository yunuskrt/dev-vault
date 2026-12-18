import React from 'react'
import { FolderGit2 } from 'lucide-react'
import RetryButton from '@/components/dashboard/RetryButton'
import OtherVaults from '@/components/vault/vault-setup/OtherVaults'
import SetupChoices from '@/components/vault/vault-setup/SetupChoices'
import { SETTINGS_ENV_FILE } from '@/lib/messages'
import type { ShownVault } from '@/types/setup'

type Props = {
  // Written for users, without paths or stack traces
  message: string
  // Set, but it doesn't work, such as a disk that was removed
  isPathSet: boolean
  // `DEVVAULT_PATH` wins, so a vault set up here would be ignored
  isPathSetByHand: boolean
  // The other vaults of this computer that can be opened
  vaults: ShownVault[]
}

const CODE = 'rounded bg-muted px-1 py-0.5 font-mono text-xs'

// Replaces the whole app: an empty sidebar looks like an empty vault
const VaultSetup = ({ message, isPathSet, isPathSetByHand, vaults }: Props) => {
  return (
    <main
      tabIndex={-1}
      className="flex min-h-dvh items-center justify-center p-6 outline-none"
    >
      <div className="w-full max-w-lg space-y-6">
        <div className="flex items-center gap-3">
          <span
            className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10"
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

        {isPathSetByHand ? (
          <p className="text-sm text-muted-foreground">
            <code className={CODE}>DEVVAULT_PATH</code> names this vault, and it
            wins over any vault set up here. Correct the path, or remove it from{' '}
            <code className={CODE}>{SETTINGS_ENV_FILE}</code> or the terminal to
            set up a vault here, then restart DevVault.
          </p>
        ) : (
          <>
            {vaults.length > 0 && <OtherVaults vaults={vaults} />}
            <SetupChoices
              heading={
                isPathSet ? 'Or set up another vault' : 'Set up your vault'
              }
            />
            <p className="text-sm text-muted-foreground">
              Or in a terminal: <code className={CODE}>devvault init</code>
            </p>
          </>
        )}

        <RetryButton variant={isPathSetByHand ? 'default' : 'outline'} />
      </div>
    </main>
  )
}

export default VaultSetup
