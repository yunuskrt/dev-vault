'use client'

import React from 'react'
import { changeItemType, FORM_FIELDS } from '@/lib/item-form'
import type {
  ItemFormErrors,
  ItemFormField,
  ItemFormValues,
} from '@/types/item-form'
import CollectionsField from '@/components/dashboard/item-form/CollectionsField'
import ContentField from '@/components/dashboard/item-form/ContentField'
import DescriptionField from '@/components/dashboard/item-form/DescriptionField'
import LanguageField from '@/components/dashboard/item-form/LanguageField'
import TagsField from '@/components/dashboard/item-form/TagsField'
import TitleField from '@/components/dashboard/item-form/TitleField'
import TypeField from '@/components/dashboard/item-form/TypeField'
import UrlField from '@/components/dashboard/item-form/UrlField'

type Props = {
  // Each field's id is this, a dash and the field's name
  idPrefix: string
  values: ItemFormValues
  errors: ItemFormErrors
  // Only when creating: an item's type can't change, so it isn't shown
  canChangeType: boolean
  // Only when creating, as the file of an item can't be replaced
  fileField?: React.ReactNode
  isDisabled: boolean
  onChange: (values: ItemFormValues) => void
}

const ItemForm = ({
  idPrefix,
  values,
  errors,
  canChangeType,
  fileField,
  isDisabled,
  onChange,
}: Props) => {
  const fieldId = (field: ItemFormField | 'type'): string =>
    `${idPrefix}-${field}`

  const set = (field: ItemFormField) => (value: string) =>
    onChange({ ...values, [field]: value })

  const isCode = values.type === 'snippet' || values.type === 'command'

  const renderField = (field: ItemFormField) => {
    const props = {
      id: fieldId(field),
      value: values[field],
      error: errors[field],
      onChange: set(field),
    }

    switch (field) {
      case 'title':
        return <TitleField key={field} {...props} />
      case 'description':
        return <DescriptionField key={field} {...props} />
      case 'language':
        return <LanguageField key={field} {...props} />
      case 'content':
        return (
          <ContentField
            key={field}
            {...props}
            isCode={isCode}
            language={values.language}
            isDisabled={isDisabled}
          />
        )
      case 'url':
        return <UrlField key={field} {...props} />
      case 'tags':
        return <TagsField key={field} {...props} />
    }
  }

  return (
    // A disabled fieldset disables every control in it, the selects too
    <fieldset disabled={isDisabled} className="flex min-w-0 flex-col gap-5">
      {canChangeType && (
        <TypeField
          id={fieldId('type')}
          value={values.type}
          onChange={(type) => onChange(changeItemType(values, type))}
        />
      )}
      {fileField}
      {FORM_FIELDS[values.type].map(renderField)}
      <CollectionsField
        id={`${idPrefix}-collections`}
        value={values.collectionIds}
        isDisabled={isDisabled}
        onChange={(collectionIds) => onChange({ ...values, collectionIds })}
      />
    </fieldset>
  )
}

export default ItemForm
