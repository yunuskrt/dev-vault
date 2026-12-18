'use client'

import React, { useState } from 'react'
import { cloneVaultFromSetup } from '@/actions/setup'
import { useSetupForm } from '@/hooks/useSetupForm'
import AddressField from '@/components/vault/vault-setup/AddressField'
import FolderField from '@/components/vault/vault-setup/FolderField'
import SetupButton from '@/components/vault/vault-setup/SetupButton'
import SetupStatus from '@/components/vault/vault-setup/SetupStatus'

type Props = {
  idPrefix: string
  onWorkingChange: (isWorking: boolean) => void
  onSetUp?: () => void
}

const CloneVaultForm = ({ idPrefix, onWorkingChange, onSetUp }: Props) => {
  const form = useSetupForm('clone', idPrefix, onWorkingChange)
  const [address, setAddress] = useState('')

  const clone = async () => {
    if (!address.trim()) {
      form.showError('address', 'Name a Git address.')
      return
    }
    const check = form.check ?? (await form.checkFolder())
    if (!check) return

    await form.run(
      'Cloning…',
      () => cloneVaultFromSetup({ address, folder: form.folder }),
      onSetUp,
    )
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        if (form.working === null) clone()
      }}
    >
      <AddressField
        form={form}
        idPrefix={idPrefix}
        label="Git address"
        hint="The address you clone with, such as an SSH or HTTPS address."
        value={address}
        onChange={setAddress}
      />
      <FolderField
        form={form}
        idPrefix={idPrefix}
        label="Folder"
        hint="A new or empty folder for the clone. ~ is your home folder."
      />
      <SetupStatus form={form} />
      <div className="flex flex-wrap gap-2">
        <SetupButton form={form} label="Clone the vault" />
      </div>
    </form>
  )
}

export default CloneVaultForm
