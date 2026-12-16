'use client'

import React, { useRef, useState } from 'react'
import { Plus } from 'lucide-react'
import AddRemoteDialog from '@/components/vault/AddRemoteDialog'
import { Button } from '@/components/ui/button'
import { TOUCH_SIZE } from '@/lib/touch'

type Props = {
  // Where the focus goes once the remote shows in place of this button
  afterAddId: string
}

const AddRemoteButton = ({ afterAddId }: Props) => {
  const [open, setOpen] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)

  return (
    <>
      <Button
        ref={buttonRef}
        variant="outline"
        className={TOUCH_SIZE}
        onClick={() => setOpen(true)}
      >
        <Plus aria-hidden="true" />
        Add a remote
      </Button>
      <AddRemoteDialog
        open={open}
        onOpenChange={setOpen}
        returnFocus={(isAdded) => {
          if (isAdded) document.getElementById(afterAddId)?.focus()
          else buttonRef.current?.focus()
        }}
      />
    </>
  )
}

export default AddRemoteButton
