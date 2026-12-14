import React from 'react'
import {
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'

type Props = {}

const MissingItem = ({}: Props) => {
  return (
    <SheetHeader className="gap-2 pr-14">
      <SheetTitle>This item isn&apos;t in your vault</SheetTitle>
      <SheetDescription>
        It may have been deleted or renamed on another computer.
      </SheetDescription>
    </SheetHeader>
  )
}

export default MissingItem
