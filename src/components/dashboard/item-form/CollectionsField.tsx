'use client'

import React from 'react'
import { Label } from '@/components/ui/label'
import { useCollectionOptions } from '@/hooks/useCollectionOptions'
import CollectionChip from '@/components/dashboard/item-form/collections-field/CollectionChip'
import CollectionPicker from '@/components/dashboard/item-form/collections-field/CollectionPicker'

type Props = {
  id: string
  value: string[]
  isDisabled: boolean
  onChange: (value: string[]) => void
}

const CollectionsField = ({ id, value, isDisabled, onChange }: Props) => {
  const options = useCollectionOptions()
  // An id no collection has is kept in the value, but has no chip
  const chosen = options.filter((option) => value.includes(option.id))

  const toggle = (collectionId: string) =>
    onChange(
      value.includes(collectionId)
        ? value.filter((chosenId) => chosenId !== collectionId)
        : [...value, collectionId],
    )

  const removeId = (index: number) => `${id}-remove-${index}`

  // The removed button had the focus, so a neighbour takes it
  const remove = (index: number) => {
    const isLast = index === chosen.length - 1
    const neighbour = isLast ? index - 1 : index + 1
    document.getElementById(neighbour < 0 ? id : removeId(neighbour))?.focus()
    const option = chosen[index]
    if (option) toggle(option.id)
  }

  return (
    <div className="flex flex-col gap-2">
      <Label id={`${id}-label`} htmlFor={id}>
        Collections
      </Label>
      <div className="flex flex-wrap items-center gap-2">
        {chosen.map((option, index) => (
          <CollectionChip
            key={option.id}
            id={removeId(index)}
            name={option.name}
            onRemove={() => remove(index)}
          />
        ))}
        <CollectionPicker
          id={id}
          options={options}
          chosen={value}
          isDisabled={isDisabled}
          onToggle={toggle}
        />
      </div>
      {options.length === 0 && (
        <p className="text-sm text-muted-foreground">
          Optional. The vault has no collections yet.
        </p>
      )}
    </div>
  )
}

export default CollectionsField
