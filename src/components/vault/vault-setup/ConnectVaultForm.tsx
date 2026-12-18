'use client'

import React, { useState } from 'react'
import { connectVaultFromSetup } from '@/actions/setup'
import { useSetupForm } from '@/hooks/useSetupForm'
import FolderField from '@/components/vault/vault-setup/FolderField'
import SetupButton from '@/components/vault/vault-setup/SetupButton'
import SetupStatus from '@/components/vault/vault-setup/SetupStatus'
import StartGitSwitch from '@/components/vault/vault-setup/StartGitSwitch'

type Props = {
  idPrefix: string
  onWorkingChange: (isWorking: boolean) => void
  onSetUp?: () => void
}

const ConnectVaultForm = ({ idPrefix, onWorkingChange, onSetUp }: Props) => {
  const form = useSetupForm('connect', idPrefix, onWorkingChange)
  const [startGit, setStartGit] = useState(true)
  const needsGit = form.check?.isRepository === false

  const connect = async () => {
    const wasChecked = form.check !== null
    const check = form.check ?? (await form.checkFolder())
    if (!check) return
    // The switch shows now, so the choice is seen before it is used
    if (!check.isRepository && !wasChecked) return

    await form.run(
      'Opening the vault…',
      () =>
        connectVaultFromSetup({
          folder: form.folder,
          startGit: !check.isRepository && startGit,
        }),
      onSetUp,
    )
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        if (form.working === null) connect()
      }}
    >
      <FolderField
        form={form}
        idPrefix={idPrefix}
        label="Folder"
        hint="The folder of a vault on this computer. ~ is your home folder."
      />
      {needsGit && (
        <StartGitSwitch
          id={`${idPrefix}-start-git`}
          checked={startGit}
          onChange={setStartGit}
        />
      )}
      <SetupStatus form={form} />
      <div className="flex flex-wrap gap-2">
        <SetupButton form={form} label="Use this vault" />
      </div>
    </form>
  )
}

export default ConnectVaultForm
