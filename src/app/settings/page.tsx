import React from 'react'
import MainHeader from '@/components/dashboard/MainHeader'
import AiSettingsSection from '@/components/settings/AiSettingsSection'
import EditorSettingsSection from '@/components/settings/EditorSettingsSection'
import VaultSettingsSection from '@/components/settings/VaultSettingsSection'
import { AI_MODEL, readApiKey } from '@/lib/ai/config'
import { readVaultInfo } from '@/lib/vault/vault-info'
import { listShownVaults } from '@/lib/vault/vault-list'

type Props = {
  searchParams: Promise<{ vault?: string | string[] }>
}

const SettingsPage = async ({ searchParams }: Props) => {
  const vaultInfo = await readVaultInfo()
  // A broken list hides only itself, as the open vault still works
  const vaults = await listShownVaults().catch(() => [])
  const { vault } = await searchParams

  return (
    <>
      <MainHeader title="Settings" subtitle="How DevVault looks and works" />
      <div className="flex flex-col gap-10 p-6">
        <VaultSettingsSection
          info={vaultInfo}
          vaults={vaults}
          isAddingAtStart={vault === 'add'}
        />
        <EditorSettingsSection />
        <AiSettingsSection hasKey={readApiKey() !== null} model={AI_MODEL} />
      </div>
    </>
  )
}

export default SettingsPage
