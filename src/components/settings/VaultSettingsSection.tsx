import React from 'react'
import InfoRow from '@/components/settings/InfoRow'
import AddRemoteButton from '@/components/settings/vault-settings-section/AddRemoteButton'
import RemoteActions from '@/components/settings/vault-settings-section/RemoteActions'
import VaultList from '@/components/settings/vault-settings-section/VaultList'
import type { ShownVault, VaultInfo } from '@/types/setup'

type Props = {
  // Read on the server; the address has any login removed
  info: VaultInfo
  vaults: ShownVault[]
  // The palette's Add a vault opens Settings with its dialog
  isAddingAtStart: boolean
}

const CODE = 'font-mono text-sm wrap-anywhere'
const HEADING_ID = 'vault-heading'
const HINT_CODE = 'rounded bg-muted px-1 py-0.5 font-mono text-xs'

const folderHint = ({ source, savedFolder }: VaultInfo): string => {
  if (source === 'setup') return 'Chosen when DevVault was set up.'
  const saved = savedFolder
    ? `Without it, DevVault would open ${savedFolder}.`
    : 'No vault was set up here besides it.'
  return `From DEVVAULT_PATH, which wins over the vault set up here. ${saved}`
}

const VaultSettingsSection = ({ info, vaults, isAddingAtStart }: Props) => {
  const { git } = info

  return (
    <section
      aria-labelledby={HEADING_ID}
      className="flex max-w-3xl flex-col gap-6"
    >
      <div>
        {/* Focused once the remote is added or removed, as its button is gone */}
        <h2
          id={HEADING_ID}
          tabIndex={-1}
          className="text-base font-semibold outline-none"
        >
          Vault
        </h2>
        <p className="text-sm text-muted-foreground">
          Where your knowledge is kept, and where it syncs to.
        </p>
      </div>

      <div className="divide-y divide-border rounded-lg border border-border">
        <InfoRow label="Folder" hint={folderHint(info)}>
          <code className={CODE}>{info.folder}</code>
        </InfoRow>

        {git.kind === 'not-a-repository' && (
          <InfoRow
            label="Git"
            hint={
              <>
                This vault isn&apos;t in Git, so it has no history and
                can&apos;t sync. To start Git, run{' '}
                <code className={HINT_CODE}>git init -b main</code> in its
                folder, then reload this page.
              </>
            }
          >
            <span className="text-sm text-muted-foreground">Not in Git</span>
          </InfoRow>
        )}
        {git.kind === 'no-remote' && (
          <InfoRow
            label="Remote"
            hint="Commits stay on this computer. Add a repository on your Git host to sync your vault."
          >
            <AddRemoteButton afterAddId={HEADING_ID} />
          </InfoRow>
        )}
        {git.kind === 'remote' && (
          <InfoRow
            label="Remote"
            hint="Sync pushes your commits to it and pulls from it."
          >
            <div className="flex min-w-0 flex-col gap-3 sm:items-end">
              <code className={CODE}>{git.address}</code>
              <RemoteActions
                afterRemoveId={HEADING_ID}
                behind={git.behind}
                next={git.next}
              />
            </div>
          </InfoRow>
        )}
        {git.kind === 'unreadable' && (
          <InfoRow label="Git" hint={git.message}>
            <span className="text-sm text-warning-text">Can&apos;t read</span>
          </InfoRow>
        )}
      </div>

      <VaultList
        vaults={vaults}
        canChange={info.source === 'setup'}
        isAddingAtStart={isAddingAtStart}
      />
    </section>
  )
}

export default VaultSettingsSection
