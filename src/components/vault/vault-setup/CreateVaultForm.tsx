'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  addRemoteFromSetup,
  connectVaultFromSetup,
  createVaultFromSetup,
} from '@/actions/setup'
import { useSetupForm } from '@/hooks/useSetupForm'
import AddressField from '@/components/vault/vault-setup/AddressField'
import FolderField from '@/components/vault/vault-setup/FolderField'
import SetupButton from '@/components/vault/vault-setup/SetupButton'
import SetupStatus from '@/components/vault/vault-setup/SetupStatus'
import StartGitSwitch from '@/components/vault/vault-setup/StartGitSwitch'

type Props = {
  idPrefix: string
  onWorkingChange: (isWorking: boolean) => void
  onSetUp?: () => void
}

const CreateVaultForm = ({ idPrefix, onWorkingChange, onSetUp }: Props) => {
  const router = useRouter()
  const form = useSetupForm('create', idPrefix, onWorkingChange)
  const [remote, setRemote] = useState('')
  const [startGit, setStartGit] = useState(true)
  // The vault was made, but its remote wasn't added
  const [isMade, setIsMade] = useState(false)
  // A vault is there already, so it offers to use that one
  const isOffer = form.check?.isVault === true && !isMade
  const needsGit = isOffer && form.check?.isRepository === false

  const create = async () => {
    const check = form.check ?? (await form.checkFolder())
    if (!check || check.isVault) return

    const data = await form.run(
      'Creating the vault…',
      () =>
        createVaultFromSetup({
          folder: form.folder,
          remote: remote.trim() || undefined,
        }),
      ({ remoteError }) => {
        if (remoteError === null) onSetUp?.()
      },
    )
    if (data?.remoteError) {
      setIsMade(true)
      form.showError('address', data.remoteError)
    }
  }

  const submit = () => {
    if (isMade) {
      return form.run(
        'Checking the address…',
        () => addRemoteFromSetup({ folder: form.folder, address: remote }),
        onSetUp,
      )
    }
    if (isOffer) {
      return form.run(
        'Opening the vault…',
        () =>
          connectVaultFromSetup({
            folder: form.folder,
            startGit: needsGit && startGit,
          }),
        onSetUp,
      )
    }
    return create()
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        if (form.working === null) submit()
      }}
    >
      <FolderField
        form={form}
        idPrefix={idPrefix}
        label="Folder"
        hint={
          isOffer
            ? 'That folder is a vault already. Use it as it is, or name another folder.'
            : 'A new or empty folder. ~ is your home folder.'
        }
        isLocked={isMade}
      />
      {needsGit && (
        <StartGitSwitch
          id={`${idPrefix}-start-git`}
          checked={startGit}
          onChange={setStartGit}
        />
      )}
      {isMade && (
        <p className="text-sm">
          The vault was made in that folder, but its remote wasn&apos;t added.
          Try another address, or open the vault and add one later.
        </p>
      )}
      {!isOffer && (
        <AddressField
          form={form}
          idPrefix={idPrefix}
          label="Git address to sync with (optional)"
          hint="An empty repository on your Git host. You can add one later."
          value={remote}
          onChange={setRemote}
        />
      )}
      <SetupStatus form={form} />
      <div className="flex flex-wrap gap-2">
        <SetupButton
          form={form}
          label={
            isMade
              ? 'Add the remote'
              : isOffer
                ? 'Use this vault'
                : 'Create the vault'
          }
        />
        {isMade && (
          <SetupButton
            form={form}
            variant="outline"
            label="Open the vault without it"
            onClick={onSetUp ?? (() => router.refresh())}
          />
        )}
      </div>
    </form>
  )
}

export default CreateVaultForm
