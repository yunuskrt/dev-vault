'use client'

import React from 'react'
import { Sparkles, Tags } from 'lucide-react'
import { useAiSuggestion } from '@/hooks/useAiSuggestion'
import { addTagToText, aiInputFromForm } from '@/lib/ai-item'
import { changeItemType, FORM_FIELDS } from '@/lib/item-form'
import type { AiSummary, AiTags } from '@/types/ai'
import type {
  ItemFormErrors,
  ItemFormField,
  ItemFormValues,
} from '@/types/item-form'
import AiButton from '@/components/dashboard/ai-suggestions/AiButton'
import CollectionsField from '@/components/dashboard/item-form/CollectionsField'
import ContentField from '@/components/dashboard/item-form/ContentField'
import DescriptionField from '@/components/dashboard/item-form/DescriptionField'
import FormSummarySuggestion from '@/components/dashboard/item-form/FormSummarySuggestion'
import FormTagSuggestions from '@/components/dashboard/item-form/FormTagSuggestions'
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

  const input = aiInputFromForm(values)
  const tagAi = useAiSuggestion<AiTags>('/api/ai/tags', `${idPrefix}-ai-tags`)
  const summaryAi = useAiSuggestion<AiSummary>(
    '/api/ai/summary',
    `${idPrefix}-ai-summary`,
  )

  // A suggestion fits the text it was made from, so new text drops it
  const dropSuggestions = () => {
    tagAi.cancel()
    summaryAi.cancel()
  }

  const set = (field: ItemFormField) => (value: string) => {
    if (field === 'title' || field === 'content') dropSuggestions()
    onChange({ ...values, [field]: value })
  }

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
        return (
          <DescriptionField
            key={field}
            {...props}
            action={
              input && (
                <AiButton
                  id={summaryAi.triggerId}
                  label="Summarize"
                  icon={<Sparkles />}
                  isRunning={summaryAi.state.status === 'running'}
                  onClick={() => summaryAi.ask(input)}
                />
              )
            }
            footer={
              input && (
                <FormSummarySuggestion
                  suggestion={summaryAi}
                  current={values.description}
                  fieldId={props.id}
                  onUse={(description) => onChange({ ...values, description })}
                  onRetry={() => summaryAi.ask(input)}
                />
              )
            }
          />
        )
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
        return (
          <TagsField
            key={field}
            {...props}
            action={
              input && (
                <AiButton
                  id={tagAi.triggerId}
                  label="Suggest tags"
                  icon={<Tags />}
                  isRunning={tagAi.state.status === 'running'}
                  onClick={() => tagAi.ask(input)}
                />
              )
            }
            footer={
              input && (
                <FormTagSuggestions
                  suggestion={tagAi}
                  idPrefix={`${idPrefix}-ai`}
                  onAccept={(tag) =>
                    onChange({
                      ...values,
                      tags: addTagToText(values.tags, tag),
                    })
                  }
                  onRetry={() => tagAi.ask(input)}
                />
              )
            }
          />
        )
    }
  }

  return (
    // A disabled fieldset disables every control in it, the selects too
    <fieldset disabled={isDisabled} className="flex min-w-0 flex-col gap-5">
      {canChangeType && (
        <TypeField
          id={fieldId('type')}
          value={values.type}
          onChange={(type) => {
            dropSuggestions()
            onChange(changeItemType(values, type))
          }}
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
