'use client'

import React, { useRef, useState } from 'react'
import ChangeRemoteDialog from '@/components/settings/vault-settings-section/ChangeRemoteDialog'
import RemoveRemoteDialog from '@/components/settings/vault-settings-section/RemoveRemoteDialog'
import { Button } from '@/components/ui/button'
import { TOUCH_SIZE } from '@/lib/touch'

type Props = {
  // Where the focus goes once these buttons are gone
  afterRemoveId: string
  behind: number
  // Another remote of the vault, which Sync would use then
  next: string | null
}

const RemoteActions = ({ afterRemoveId, behind, next }: Props) => {
  const [isChanging, setIsChanging] = useState(false)
  const [isRemoving, setIsRemoving] = useState(false)
  const changeRef = useRef<HTMLButtonElement>(null)
  const removeRef = useRef<HTMLButtonElement>(null)

  return (
    <div className="flex shrink-0 gap-2">
      <Button
        ref={changeRef}
        variant="outline"
        className={TOUCH_SIZE}
        onClick={() => setIsChanging(true)}
      >
        Change<span className="sr-only"> the remote</span>
      </Button>
      <Button
        ref={removeRef}
        variant="outline"
        className={TOUCH_SIZE}
        onClick={() => setIsRemoving(true)}
      >
        Remove<span className="sr-only"> the remote</span>
      </Button>
      <ChangeRemoteDialog
        open={isChanging}
        onOpenChange={setIsChanging}
        returnFocus={() => changeRef.current?.focus()}
        behind={behind}
      />
      <RemoveRemoteDialog
        open={isRemoving}
        onOpenChange={setIsRemoving}
        returnFocus={(isRemoved) => {
          if (isRemoved) document.getElementById(afterRemoveId)?.focus()
          else removeRef.current?.focus()
        }}
        behind={behind}
        next={next}
      />
    </div>
  )
}

export default RemoteActions
