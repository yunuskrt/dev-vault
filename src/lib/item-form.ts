import { ITEM_LIMITS } from '@/lib/item-limits'
import { PLAIN_TEXT } from '@/lib/languages'
import { isWebUrl } from '@/lib/safe-url'
import type {
  FormItemType,
  ItemEditCheck,
  ItemFormCheck,
  ItemFormData,
  ItemFormErrors,
  ItemFormField,
  ItemFormInput,
  ItemFormPatch,
  ItemFormValues,
} from '@/types/item-form'
import type { Item, ItemTypeId } from '@/types/vault'

// No vault imports: the dialog in the browser uses this file

export const FORM_ITEM_TYPES: readonly FormItemType[] = [
  'snippet',
  'prompt',
  'note',
  'command',
  'url',
]

// In the order they show, which is also the order the focus checks them
export const FORM_FIELDS: Record<ItemTypeId, readonly ItemFormField[]> = {
  snippet: ['title', 'description', 'language', 'content', 'tags'],
  command: ['title', 'description', 'language', 'content', 'tags'],
  prompt: ['title', 'description', 'content', 'tags'],
  note: ['title', 'description', 'content', 'tags'],
  url: ['title', 'description', 'url', 'tags'],
  // A new file for an item is phase 21
  image: ['title', 'description', 'tags'],
  file: ['title', 'description', 'tags'],
}

export const CONTENT_TOO_LONG = 'This is too long to save.'

const formatCount = (value: number): string => value.toLocaleString('en-US')

export const isFormItemType = (value: string): value is FormItemType =>
  (FORM_ITEM_TYPES as readonly string[]).includes(value)

export const emptyItemForm = (type: FormItemType): ItemFormValues => ({
  type,
  title: '',
  description: '',
  language: PLAIN_TEXT,
  content: '',
  url: '',
  tags: '',
})

// What the new type has no field for is emptied, so it isn't sent later
export const changeItemType = (
  values: ItemFormValues,
  type: FormItemType,
): ItemFormValues => {
  const fields = FORM_FIELDS[type]
  const empty = emptyItemForm(type)

  return {
    type,
    title: values.title,
    description: values.description,
    tags: values.tags,
    language: fields.includes('language') ? values.language : empty.language,
    content: fields.includes('content') ? values.content : empty.content,
    url: fields.includes('url') ? values.url : empty.url,
  }
}

// The language always has a value, so choosing one isn't text to lose
export const hasItemText = (values: ItemFormValues): boolean =>
  FORM_FIELDS[values.type].some(
    (field) => field !== 'language' && values[field].trim() !== '',
  )

// `React` and `react` are one tag, and the first one typed stays
export const parseTags = (text: string): string[] => {
  const seen = new Set<string>()
  const tags: string[] = []

  for (const part of text.split(',')) {
    const tag = part.trim().replace(/^#+/, '').trim()
    const key = tag.toLowerCase()

    if (!tag || seen.has(key)) continue

    seen.add(key)
    tags.push(tag)
  }

  return tags
}

// A scheme is left alone, so `javascript:` stays and is refused
const HAS_SCHEME = /^[a-z][a-z\d+.-]*:(?!\d)/i

export const withWebScheme = (value: string): string => {
  const trimmed = value.trim()
  if (!trimmed || HAS_SCHEME.test(trimmed)) return trimmed

  return `https://${trimmed}`
}

const checkTitle = (title: string): string | undefined => {
  if (!title) return 'A title is required.'
  if (title.length > ITEM_LIMITS.title)
    return `The title can be at most ${formatCount(ITEM_LIMITS.title)} characters.`
}

const checkDescription = (description: string): string | undefined => {
  if (description.length > ITEM_LIMITS.description)
    return `The description can be at most ${formatCount(ITEM_LIMITS.description)} characters.`
}

const checkLanguage = (language: string): string | undefined => {
  if (!language) return 'Choose a language.'
  if (language.length > ITEM_LIMITS.language)
    return `The language can be at most ${formatCount(ITEM_LIMITS.language)} characters.`
}

const checkContent = (content: string): string | undefined => {
  if (content.length > ITEM_LIMITS.content) return CONTENT_TOO_LONG
}

const checkUrl = (url: string): string | undefined => {
  if (!url) return 'An address is required.'
  if (!isWebUrl(url)) return 'The address must start with http:// or https://.'
}

const checkTags = (tags: string[]): string | undefined => {
  if (tags.length > ITEM_LIMITS.tags)
    return `Use at most ${formatCount(ITEM_LIMITS.tags)} tags.`
  if (tags.some((tag) => tag.length > ITEM_LIMITS.tag))
    return `A tag can be at most ${formatCount(ITEM_LIMITS.tag)} characters.`
}

// Content is sent as typed: spaces can matter in code
const formData = (values: ItemFormValues): ItemFormData => ({
  title: values.title.trim(),
  description: values.description.trim(),
  language: values.language.trim(),
  content: values.content,
  url: withWebScheme(values.url),
  tags: parseTags(values.tags),
})

const checkField = (
  field: ItemFormField,
  data: ItemFormData,
): string | undefined => {
  switch (field) {
    case 'title':
      return checkTitle(data.title)
    case 'description':
      return checkDescription(data.description)
    case 'language':
      return checkLanguage(data.language)
    case 'content':
      return checkContent(data.content)
    case 'url':
      return checkUrl(data.url)
    case 'tags':
      return checkTags(data.tags)
  }
}

const checkFields = (
  fields: readonly ItemFormField[],
  data: ItemFormData,
): ItemFormErrors => {
  const errors: ItemFormErrors = {}

  for (const field of fields) {
    const message = checkField(field, data)
    if (message !== undefined) errors[field] = message
  }

  return errors
}

const hasErrors = (errors: ItemFormErrors): boolean =>
  Object.keys(errors).length > 0

// Only the fields of the type are checked and sent
export const checkItemForm = (values: ItemFormValues): ItemFormCheck => {
  const fields = FORM_FIELDS[values.type]
  const has = (field: ItemFormField): boolean => fields.includes(field)
  const data = formData(values)

  const errors = checkFields(fields, data)
  if (hasErrors(errors)) return { success: false, errors }

  const input: ItemFormInput = {
    type: values.type,
    title: data.title,
    ...(data.description ? { description: data.description } : {}),
    ...(has('language') ? { language: data.language } : {}),
    ...(has('content') ? { content: data.content } : {}),
    ...(has('url') ? { url: data.url } : {}),
    tags: data.tags,
  }

  return { success: true, data: input }
}

// The form shows what the file holds, so a save without edits is empty
export const itemFormValues = (item: Item): ItemFormValues => ({
  type: item.type,
  title: item.title,
  description: item.description ?? '',
  language: ('language' in item && item.language) || PLAIN_TEXT,
  content: ('content' in item && item.content) || '',
  url: item.type === 'url' ? item.url : '',
  tags: item.tags.join(', '),
})

const sameData = (
  field: ItemFormField,
  before: ItemFormData,
  after: ItemFormData,
): boolean =>
  field === 'tags'
    ? before.tags.join('\n') === after.tags.join('\n')
    : before[field] === after[field]

export const changedFields = (
  initial: ItemFormValues,
  values: ItemFormValues,
): ItemFormField[] => {
  const before = formData(initial)
  const after = formData(values)

  return FORM_FIELDS[values.type].filter(
    (field) => !sameData(field, before, after),
  )
}

// Only what changed is checked, so an old fault elsewhere doesn't block
export const checkItemEdit = (
  initial: ItemFormValues,
  values: ItemFormValues,
): ItemEditCheck => {
  const fields = changedFields(initial, values)
  const data = formData(values)

  const errors = checkFields(fields, data)
  if (hasErrors(errors)) return { success: false, errors }

  const patch: ItemFormPatch = Object.fromEntries(
    fields.map((field) => [field, data[field]]),
  )

  return { success: true, patch }
}

// A message stays only while its field still holds what was refused
export const clearChangedErrors = (
  errors: ItemFormErrors,
  before: ItemFormValues,
  after: ItemFormValues,
): ItemFormErrors =>
  Object.fromEntries(
    Object.entries(errors).filter(
      ([field]) =>
        before[field as ItemFormField] === after[field as ItemFormField],
    ),
  ) as ItemFormErrors

export const firstErrorField = (
  type: ItemTypeId,
  errors: ItemFormErrors,
): ItemFormField | undefined =>
  FORM_FIELDS[type].find((field) => errors[field] !== undefined)
