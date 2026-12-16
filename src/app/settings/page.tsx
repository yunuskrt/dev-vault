import React from 'react'
import MainHeader from '@/components/dashboard/MainHeader'
import AiSettingsSection from '@/components/settings/AiSettingsSection'
import EditorSettingsSection from '@/components/settings/EditorSettingsSection'
import VaultSettingsSection from '@/components/settings/VaultSettingsSection'
import { AI_MODEL, readApiKey } from '@/lib/ai/config'
import { readVaultInfo } from '@/lib/vault/vault-info'

type Props = {}

const SettingsPage = async ({}: Props) => {
  const vaultInfo = await readVaultInfo()

  return (
    <>
      <MainHeader title="Settings" subtitle="How DevVault looks and works" />
      <div className="flex flex-col gap-10 p-6">
        <VaultSettingsSection info={vaultInfo} />
        <EditorSettingsSection />
        <AiSettingsSection hasKey={readApiKey() !== null} model={AI_MODEL} />
      </div>
    </>
  )
}

export default SettingsPage
