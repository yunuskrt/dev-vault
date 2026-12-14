import React from 'react'
import MainHeader from '@/components/dashboard/MainHeader'
import EditorSettingsSection from '@/components/settings/EditorSettingsSection'

type Props = {}

const SettingsPage = ({}: Props) => {
  return (
    <>
      <MainHeader title="Settings" subtitle="How DevVault looks and works" />
      <div className="p-6">
        <EditorSettingsSection />
      </div>
    </>
  )
}

export default SettingsPage
