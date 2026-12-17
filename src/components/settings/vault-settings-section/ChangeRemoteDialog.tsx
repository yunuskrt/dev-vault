'use client'

import React from 'react'
import { changeVaultRemote } from '@/actions/setup'
import NotPulledNote from '@/components/settings/vault-settings-section/NotPulledNote'
import RemoteDialog from '@/components/vault/RemoteDialog'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  returnFocus: () => void
  behind: number
}

const ChangeRemoteDialog = ({ behind, ...rest }: Props) => {
  return (
    <RemoteDialog
      {...rest}
      title="Change the remote"
      description="Sync then uses the new address. The old repository isn't deleted, but it no longer gets your changes."
      note={behind > 0 && <NotPulledNote behind={behind} />}
      submitLabel="Change the remote"
      doneMessage="Remote changed. Sync to bring both up to date."
      send={(address) => changeVaultRemote({ address })}
    />
  )
}

export default ChangeRemoteDialog
