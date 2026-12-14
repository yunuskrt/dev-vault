import React from 'react'
import { Pencil } from 'lucide-react'
import { Button } from '@/components/ui/button'

type Props = {
  id: string
  onClick: () => void
}

const EditButton = ({ id, onClick }: Props) => {
  return (
    <Button id={id} variant="secondary" size="sm" onClick={onClick}>
      <Pencil />
      {/* Only the icon on a phone, so five buttons fit in one row */}
      <span className="sr-only sm:not-sr-only">Edit</span>
    </Button>
  )
}

export default EditButton
