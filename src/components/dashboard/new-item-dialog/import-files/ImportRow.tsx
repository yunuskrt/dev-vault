'use client'

import React from 'react'
import { Loader2, RotateCcw, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { formatFileSize } from '@/lib/format'
import { ITEM_TYPE_META } from '@/lib/item-types'
import { LANGUAGES } from '@/lib/languages'
import type {
  ImportItemType,
  ImportRow as Row,
  ImportRowPatch,
} from '@/types/import-files'
import TypeIcon from '@/components/dashboard/TypeIcon'

type Props = {
  row: Row
  // Each field's id is this, a dash and the field's name
  idPrefix: string
  isDisabled: boolean
  onChange: (patch: ImportRowPatch) => void
  onRemove: () => void
  onRetry: () => void
}

const hasLanguage = (type: ImportItemType): boolean =>
  type === 'snippet' || type === 'command'

const statusText = (row: Row): string | null => {
  if (row.status !== 'saving') return null
  if (row.percent === null || row.percent === 100) return 'Saving…'
  return `Uploading ${row.percent}%`
}

const ImportRow = ({
  row,
  idPrefix,
  isDisabled,
  onChange,
  onRemove,
  onRetry,
}: Props) => {
  const status = statusText(row)
  const isEditable = row.status === 'waiting' || row.status === 'failed'
  const languageLabel =
    LANGUAGES.find((language) => language.value === row.language)?.label ??
    row.language

  return (
    <li
      aria-busy={row.status === 'reading' || row.status === 'saving'}
      className="flex flex-col gap-3 rounded-lg border border-border p-3"
    >
      <div className="flex items-center gap-3">
        <TypeIcon type={row.type} chip />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium wrap-anywhere">{row.name}</p>
          <p className="text-sm text-muted-foreground">
            {row.size === null ? 'Folder' : formatFileSize(row.size)}
          </p>
        </div>
        {status && (
          <p className="flex items-center gap-1.5 text-sm text-muted-foreground tabular-nums">
            <Loader2 aria-hidden="true" className="size-4 animate-spin" />
            {status}
          </p>
        )}
        <Button
          id={`${idPrefix}-remove`}
          type="button"
          variant="outline"
          size="sm"
          disabled={isDisabled}
          aria-label={`Remove ${row.name}`}
          onClick={onRemove}
        >
          <X aria-hidden="true" />
          <span className="max-sm:sr-only">Remove</span>
        </Button>
      </div>

      {row.status === 'reading' && (
        <div aria-label="Reading the file" className="flex flex-col gap-2">
          <div className="h-8 animate-pulse rounded-lg bg-muted" />
          <div className="h-8 w-1/2 animate-pulse rounded-lg bg-muted" />
        </div>
      )}

      {row.status !== 'reading' && row.status !== 'refused' && (
        <div className="grid gap-3 sm:grid-cols-[1fr_9rem_9rem]">
          <div className="flex min-w-0 flex-col gap-1.5">
            <Label htmlFor={`${idPrefix}-title`}>Title</Label>
            <Input
              id={`${idPrefix}-title`}
              value={row.title}
              disabled={isDisabled || !isEditable}
              onChange={(event) => onChange({ title: event.target.value })}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${idPrefix}-type`}>Type</Label>
            <Select
              value={row.type}
              disabled={isDisabled || !isEditable || row.types.length < 2}
              onValueChange={(type) => {
                const next = row.types.find((option) => option === type)
                if (next) onChange({ type: next })
              }}
            >
              <SelectTrigger id={`${idPrefix}-type`} className="w-full">
                <SelectValue>{ITEM_TYPE_META[row.type].label}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {row.types.map((type) => (
                  <SelectItem key={type} value={type}>
                    {ITEM_TYPE_META[type].label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {hasLanguage(row.type) && (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${idPrefix}-language`}>Language</Label>
              <Select
                value={row.language}
                disabled={isDisabled || !isEditable}
                onValueChange={(language) => onChange({ language })}
              >
                <SelectTrigger id={`${idPrefix}-language`} className="w-full">
                  <SelectValue>{languageLabel}</SelectValue>
                </SelectTrigger>
                <SelectContent className="max-h-72">
                  {LANGUAGES.map((language) => (
                    <SelectItem key={language.value} value={language.value}>
                      {language.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>
      )}

      {row.reason && (
        <div className="flex flex-wrap items-center gap-3">
          <p className="min-w-0 flex-1 text-sm wrap-anywhere text-destructive">
            {row.reason}
          </p>
          {row.status === 'failed' && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isDisabled}
              aria-label={`Try ${row.name} again`}
              onClick={onRetry}
            >
              <RotateCcw aria-hidden="true" />
              Try again
            </Button>
          )}
        </div>
      )}
    </li>
  )
}

export default ImportRow
