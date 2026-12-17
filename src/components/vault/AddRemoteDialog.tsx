'use client'

import React from 'react'
import { addRemoteToVault } from '@/actions/setup'
import RemoteDialog from '@/components/vault/RemoteDialog'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  // The button that opened it may be gone once a remote is added
  returnFocus: (isAdded: boolean) => void
}

const AddRemoteDialog = (props: Props) => {
  return (
    <RemoteDialog
      {...props}
      title="Add a remote"
      description="Sync then pushes your vault to it, and pulls from it later."
      submitLabel="Add the remote"
      doneMessage="Remote added. Sync to bring both up to date."
      send={(address) => addRemoteToVault({ address })}
    />
  )
}

export default AddRemoteDialog
