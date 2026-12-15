import { describe, expect, it } from 'vitest'

import {
  changedFields,
  changeItemType,
  checkFile,
  checkFileSize,
  checkItemEdit,
  checkItemForm,
  clearChangedErrors,
  emptyItemForm,
  FORM_FIELDS,
  firstErrorField,
  hasItemInput,
  hasItemText,
  isItemEditChanged,
  isUploadType,
  itemFormValues,
  parseTags,
  refusedFileMessage,
  titleForFile,
  titleFromFileName,
  withWebScheme,
} from '@/lib/item-form'
import { ITEM_LIMITS } from '@/lib/item-limits'
import type { ItemFormValues } from '@/types/item-form'
import type { Item, ItemTypeId } from '@/types/vault'

const ITEM_TYPES = Object.keys(FORM_FIELDS) as ItemTypeId[]

const PHOTO = { name: 'photo.png', size: 10 }

const form = (
  type: ItemTypeId,
  values: Partial<ItemFormValues> = {},
): ItemFormValues => ({ ...emptyItemForm(type), ...values })

describe('parseTags', () => {
  it('trims, drops a leading #, and skips empty tags', () => {
    expect(parseTags('  react , #hooks,, ##state ,  ')).toEqual([
      'react',
      'hooks',
      'state',
    ])
  })

  it('keeps the first spelling of tags that differ only in case', () => {
    expect(parseTags('React, react, REACT, hooks, Hooks')).toEqual([
      'React',
      'hooks',
    ])
  })

  it('counts a tag with and without # as the same', () => {
    expect(parseTags('#docker, docker')).toEqual(['docker'])
  })

  it('keeps spaces inside a tag', () => {
    expect(parseTags('machine learning')).toEqual(['machine learning'])
  })

  it('returns nothing for an empty field', () => {
    expect(parseTags('')).toEqual([])
    expect(parseTags(' , # ,')).toEqual([])
  })
})

describe('withWebScheme', () => {
  it('puts https:// in front of an address without a scheme', () => {
    expect(withWebScheme('example.com')).toBe('https://example.com')
    expect(withWebScheme('  example.com/docs ')).toBe(
      'https://example.com/docs',
    )
  })

  it('treats a host with a port as having no scheme', () => {
    expect(withWebScheme('localhost:3000')).toBe('https://localhost:3000')
    expect(withWebScheme('example.com:8080/x')).toBe(
      'https://example.com:8080/x',
    )
  })

  it('leaves any scheme alone, so a wrong one is refused later', () => {
    expect(withWebScheme('http://example.com')).toBe('http://example.com')
    expect(withWebScheme('javascript:alert(1)')).toBe('javascript:alert(1)')
    expect(withWebScheme('file:///etc/passwd')).toBe('file:///etc/passwd')
    expect(withWebScheme('mailto:a@example.com')).toBe('mailto:a@example.com')
  })

  it('leaves an empty field empty', () => {
    expect(withWebScheme('   ')).toBe('')
  })
})

describe('checkItemForm', () => {
  it('sends a snippet with its language, content and tags', () => {
    const check = checkItemForm(
      form('snippet', {
        title: '  Debounce  ',
        description: ' A hook ',
        language: 'typescript',
        content: '  const x = 1\n',
        url: 'https://left.over',
        tags: 'react, React, #hooks',
      }),
    )

    expect(check).toEqual({
      success: true,
      data: {
        type: 'snippet',
        title: 'Debounce',
        description: 'A hook',
        language: 'typescript',
        // Content is sent as typed: spaces can matter in code
        content: '  const x = 1\n',
        tags: ['react', 'hooks'],
      },
    })
  })

  it('sends a command like a snippet', () => {
    const check = checkItemForm(
      form('command', { title: 'Ports', language: 'bash', content: 'lsof' }),
    )

    expect(check.success && check.data).toEqual({
      type: 'command',
      title: 'Ports',
      language: 'bash',
      content: 'lsof',
      tags: [],
    })
  })

  it.each(['prompt', 'note'] as const)(
    'sends a %s with content and no language',
    (type) => {
      const check = checkItemForm(
        form(type, { title: 'Text', content: 'Body', language: 'python' }),
      )

      expect(check.success && check.data).toEqual({
        type,
        title: 'Text',
        content: 'Body',
        tags: [],
      })
    },
  )

  it('sends a link with only its address', () => {
    const check = checkItemForm(
      form('url', {
        title: 'Docs',
        url: 'example.com/docs',
        content: 'left over',
      }),
    )

    expect(check.success && check.data).toEqual({
      type: 'url',
      title: 'Docs',
      url: 'https://example.com/docs',
      tags: [],
    })
  })

  it('allows empty content, as a vault can have empty files', () => {
    const check = checkItemForm(form('note', { title: 'Empty' }))

    expect(check.success && check.data).toMatchObject({ content: '' })
  })

  it('leaves out an empty description', () => {
    const check = checkItemForm(form('note', { title: 'x', description: ' ' }))

    expect(check.success && 'description' in check.data).toBe(false)
  })

  it('requires a title, and only spaces are not one', () => {
    for (const type of ITEM_TYPES) {
      const check = checkItemForm(
        form(type, { title: '   ', url: 'a.com' }),
        PHOTO,
      )
      expect(check).toEqual({
        success: false,
        errors: { title: 'A title is required.' },
      })
    }
  })

  it('requires an address for a link', () => {
    const check = checkItemForm(form('url', { title: 'Docs' }))

    expect(check.success || check.errors).toEqual({
      url: 'An address is required.',
    })
  })

  it.each(['javascript:alert(1)', 'file:///etc/passwd', 'ftp://example.com'])(
    'refuses %s as an address',
    (url) => {
      const check = checkItemForm(form('url', { title: 'Docs', url }))

      expect(check.success || check.errors.url).toBe(
        'The address must start with http:// or https://.',
      )
    },
  )

  it('ignores an address on a type that has none', () => {
    const check = checkItemForm(
      form('note', { title: 'x', url: 'javascript:alert(1)' }),
    )

    expect(check.success).toBe(true)
  })

  it('refuses content one character over the limit', () => {
    const atLimit = 'ş'.repeat(ITEM_LIMITS.content)

    expect(
      checkItemForm(form('note', { title: 'x', content: atLimit })).success,
    ).toBe(true)

    const check = checkItemForm(
      form('note', { title: 'x', content: `${atLimit}ş` }),
    )
    expect(check.success || check.errors).toEqual({
      content: 'This is too long to save.',
    })
  })

  it('refuses a title and a description over their limits', () => {
    const check = checkItemForm(
      form('note', {
        title: 'x'.repeat(ITEM_LIMITS.title + 1),
        description: 'x'.repeat(ITEM_LIMITS.description + 1),
      }),
    )

    expect(check.success || check.errors).toEqual({
      title: 'The title can be at most 200 characters.',
      description: 'The description can be at most 2,000 characters.',
    })
  })

  it('refuses a tag that is too long, and too many tags', () => {
    const longTag = checkItemForm(
      form('note', { title: 'x', tags: 'x'.repeat(ITEM_LIMITS.tag + 1) }),
    )
    expect(longTag.success || longTag.errors.tags).toBe(
      'A tag can be at most 50 characters.',
    )

    const many = Array.from({ length: ITEM_LIMITS.tags + 1 }, (_, i) => `t${i}`)
    const tooMany = checkItemForm(
      form('note', { title: 'x', tags: many.join(',') }),
    )
    expect(tooMany.success || tooMany.errors.tags).toBe('Use at most 50 tags.')
  })

  it('counts repeated tags once against the limit', () => {
    const repeated = Array(ITEM_LIMITS.tags + 10).fill('same')
    const check = checkItemForm(
      form('note', { title: 'x', tags: repeated.join(',') }),
    )

    expect(check.success && check.data.tags).toEqual(['same'])
  })

  it('sends the chosen collections, and none when none were chosen', () => {
    const note = form('note', { title: 'T', collectionIds: ['a', 'b'] })
    const check = checkItemForm(note)

    expect(check.success && check.data.collectionIds).toEqual(['a', 'b'])
    expect(checkItemForm(form('note', { title: 'T' }))).toEqual({
      success: true,
      data: { type: 'note', title: 'T', content: '', tags: [] },
    })
  })

  it('requires a language for code', () => {
    const check = checkItemForm(form('snippet', { title: 'x', language: '' }))

    expect(check.success || check.errors).toEqual({
      language: 'Choose a language.',
    })
  })
})

describe('changeItemType', () => {
  it('keeps the fields both types have', () => {
    const snippet = form('snippet', {
      title: 'T',
      description: 'D',
      language: 'python',
      content: 'C',
      tags: 'a',
    })

    expect(changeItemType(snippet, 'command')).toEqual({
      ...snippet,
      type: 'command',
    })
    expect(changeItemType(snippet, 'note')).toEqual({
      ...emptyItemForm('note'),
      title: 'T',
      description: 'D',
      content: 'C',
      tags: 'a',
    })
  })

  it('keeps the chosen collections, which every type has', () => {
    const snippet = form('snippet', { collectionIds: ['a'] })

    expect(changeItemType(snippet, 'url').collectionIds).toEqual(['a'])
  })

  it('empties what the new type has no field for', () => {
    const snippet = form('snippet', {
      title: 'T',
      language: 'python',
      content: 'C',
    })
    const link = changeItemType(snippet, 'url')

    expect(link).toEqual({ ...emptyItemForm('url'), title: 'T' })
    // And back again: the content isn't kept out of sight
    expect(changeItemType(link, 'snippet')).toEqual({
      ...emptyItemForm('snippet'),
      title: 'T',
    })
  })
})

describe('hasItemText', () => {
  it('is false for an empty form of every type', () => {
    for (const type of ITEM_TYPES) {
      expect(hasItemText(emptyItemForm(type))).toBe(false)
    }
  })

  it('is false when only the language or the type was chosen', () => {
    expect(hasItemText(form('snippet', { language: 'rust' }))).toBe(false)
  })

  it('is false for spaces only', () => {
    expect(hasItemText(form('note', { title: '  ', content: '\n\n' }))).toBe(
      false,
    )
  })

  it.each(['title', 'description', 'content', 'tags'] as const)(
    'is true with text in the %s',
    (field) => {
      expect(hasItemText(form('note', { [field]: 'x' }))).toBe(true)
    },
  )

  it('is true with an address on a link', () => {
    expect(hasItemText(form('url', { url: 'a' }))).toBe(true)
  })
})

describe('hasItemInput', () => {
  it('is false for an empty form', () => {
    expect(hasItemInput(emptyItemForm('note'))).toBe(false)
  })

  it('is true with text, or with a collection chosen', () => {
    expect(hasItemInput(form('note', { title: 'x' }))).toBe(true)
    expect(hasItemInput(emptyItemForm('note', ['a']))).toBe(true)
  })
})

describe('clearChangedErrors', () => {
  it('drops the message of each field that changed, and keeps the rest', () => {
    const before = form('url', { title: '', url: 'javascript:alert(1)' })
    const errors = {
      title: 'A title is required.',
      url: 'The address must start with http:// or https://.',
    }

    expect(
      clearChangedErrors(errors, before, { ...before, url: 'example.com' }),
    ).toEqual({ title: 'A title is required.' })
    expect(
      clearChangedErrors(errors, before, { ...before, tags: 'a' }),
    ).toEqual(errors)
  })
})

describe('firstErrorField', () => {
  it('follows the order the fields show in', () => {
    expect(
      firstErrorField('snippet', {
        tags: 'x',
        content: 'x',
        title: 'x',
      }),
    ).toBe('title')
    expect(firstErrorField('url', { tags: 'x', url: 'x' })).toBe('url')
    expect(firstErrorField('note', {})).toBeUndefined()
  })
})

describe('isUploadType', () => {
  it('is true for the two types that hold a file', () => {
    expect(ITEM_TYPES.filter(isUploadType)).toEqual(['image', 'file'])
  })
})

describe('the file of a new item', () => {
  it('is required for an image and for a file', () => {
    for (const type of ['image', 'file'] as const) {
      expect(checkItemForm(form(type, { title: 'x' }))).toEqual({
        success: false,
        errors: { file: 'Choose a file.' },
      })
    }
  })

  it('is not asked for by the other types', () => {
    expect(checkItemForm(form('note', { title: 'x' })).success).toBe(true)
  })

  it('reports the file and the title together', () => {
    const check = checkItemForm(form('file'))

    expect(check.success || check.errors).toEqual({
      file: 'Choose a file.',
      title: 'A title is required.',
    })
  })

  it('sends only the fields an upload has', () => {
    const values = form('image', {
      title: ' Photo ',
      description: ' At sea ',
      tags: '#a, b',
      content: 'left over',
      url: 'a.com',
    })

    expect(checkItemForm(values, PHOTO)).toEqual({
      success: true,
      data: {
        type: 'image',
        title: 'Photo',
        description: 'At sea',
        tags: ['a', 'b'],
      },
    })
  })

  it('sends the collections of an upload', () => {
    const values = form('file', { title: 'Doc', collectionIds: ['a'] })
    const check = checkItemForm(values, PHOTO)

    expect(check.success && check.data.collectionIds).toEqual(['a'])
  })

  it('must be an image for the type Image, and can be anything for File', () => {
    const pdf = { name: 'cv.pdf', size: 10 }

    expect(checkFile('image', PHOTO)).toBeUndefined()
    expect(checkFile('image', pdf)).toBe(
      "That isn't an image. Choose the type File for it.",
    )
    expect(checkFile('file', pdf)).toBeUndefined()
    expect(checkFile('file', PHOTO)).toBeUndefined()
  })

  it('can be exactly 25MB, but not larger and not empty', () => {
    const size = 25 * 1024 * 1024
    const tooLarge = 'That file is larger than the 25MB limit.'

    expect(checkFileSize({ name: 'a', size })).toBeUndefined()
    expect(checkFileSize({ name: 'a', size: size + 1 })).toBe(tooLarge)
    expect(checkFileSize({ name: 'a', size: 0 })).toBe('That file is empty.')
    expect(checkFile('file', { name: 'a', size: size + 1 })).toBe(tooLarge)
  })

  it('gets the focus before the title when both are wrong', () => {
    expect(firstErrorField('image', { title: 'x', file: 'x' })).toBe('file')
  })

  it('keeps its message when another field changes', () => {
    const before = form('file')

    expect(
      clearChangedErrors({ file: 'x', title: 'x' }, before, {
        ...before,
        title: 'New',
      }),
    ).toEqual({ file: 'x' })
  })
})

describe('refusedFileMessage', () => {
  it('is only the reason when no file was chosen yet', () => {
    expect(refusedFileMessage('That file is empty.', 'a.txt', null)).toBe(
      'That file is empty.',
    )
  })

  it('names both files when another one is kept', () => {
    expect(refusedFileMessage('That file is empty.', '$&.txt', 'cv.pdf')).toBe(
      '"$&.txt" is empty. "cv.pdf" is still chosen.',
    )
    expect(refusedFileMessage('Choose one file.', null, 'cv.pdf')).toBe(
      'Choose one file. "cv.pdf" is still chosen.',
    )
  })
})

describe('titleFromFileName', () => {
  it('is the name with its ending', () => {
    expect(titleFromFileName('My photo.png')).toBe('My photo.png')
  })

  it('is cut at the limit, and never inside an emoji', () => {
    const room = ITEM_LIMITS.title - 1

    expect(titleFromFileName('a'.repeat(500))).toHaveLength(ITEM_LIMITS.title)
    expect(titleFromFileName(`${'a'.repeat(room)}😀.png`)).toBe(
      'a'.repeat(room),
    )
  })
})

describe('titleForFile', () => {
  it('fills an empty title', () => {
    expect(titleForFile('', null, 'a.png')).toBe('a.png')
    expect(titleForFile('  ', null, 'a.png')).toBe('a.png')
  })

  it('keeps a title that was typed', () => {
    expect(titleForFile('Mine', null, 'a.png')).toBe('Mine')
    expect(titleForFile('Mine', 'a.png', 'b.png')).toBe('Mine')
    expect(titleForFile('Mine', 'a.png', null)).toBe('Mine')
  })

  it('follows the file when the title came from it', () => {
    expect(titleForFile('a.png', 'a.png', 'b.png')).toBe('b.png')
    expect(titleForFile('a.png', 'a.png', null)).toBe('')
  })
})

const BASE = {
  collectionIds: [],
  favorite: false,
  pinned: false,
  createdAt: '2026-12-14T10:00:00.000Z',
  updatedAt: '2026-12-14T10:00:00.000Z',
}

const snippet: Item = {
  ...BASE,
  id: 'debounce',
  type: 'snippet',
  title: 'Debounce',
  description: 'Waits for a pause.',
  language: 'typescript',
  content: 'const x = 1  \n',
  tags: ['react', 'hooks'],
}

describe('itemFormValues', () => {
  it('fills the form with what the item holds', () => {
    expect(itemFormValues(snippet)).toEqual({
      type: 'snippet',
      title: 'Debounce',
      description: 'Waits for a pause.',
      language: 'typescript',
      content: 'const x = 1  \n',
      url: '',
      tags: 'react, hooks',
      collectionIds: [],
    })
  })

  it('holds the collections of the item', () => {
    const item = { ...snippet, collectionIds: ['a', 'gone'] }
    expect(itemFormValues(item).collectionIds).toEqual(['a', 'gone'])
  })

  it('gives an image only the fields it has, and plain text', () => {
    const image: Item = {
      ...BASE,
      id: 'logo',
      type: 'image',
      title: 'Logo',
      fileName: 'logo.png',
      tags: [],
    }

    expect(itemFormValues(image)).toMatchObject({
      type: 'image',
      description: '',
      language: 'text',
      content: '',
      tags: '',
    })
  })
})

describe('changedFields', () => {
  const initial = itemFormValues(snippet)

  it('finds nothing in an untouched form', () => {
    expect(changedFields(initial, initial)).toEqual([])
  })

  it('ignores spaces around a title, a description and the tags', () => {
    const values = {
      ...initial,
      title: '  Debounce ',
      description: 'Waits for a pause. ',
      tags: ' react,hooks, ',
    }

    expect(changedFields(initial, values)).toEqual([])
  })

  it('counts spaces in the content, where they can matter', () => {
    expect(
      changedFields(initial, { ...initial, content: 'const x = 1\n' }),
    ).toEqual(['content'])
  })

  it('counts a tag that only changed case, or moved', () => {
    expect(
      changedFields(initial, { ...initial, tags: 'React, hooks' }),
    ).toEqual(['tags'])
    expect(
      changedFields(initial, { ...initial, tags: 'hooks, react' }),
    ).toEqual(['tags'])
  })

  it('looks only at the fields of the type', () => {
    const image = { ...initial, type: 'image' as const, content: 'x' }
    expect(changedFields({ ...initial, type: 'image' }, image)).toEqual([])
  })
})

describe('checkItemEdit', () => {
  const initial = itemFormValues(snippet)

  it('sends only what changed', () => {
    expect(
      checkItemEdit(initial, { ...initial, title: ' Debounce hook ' }),
    ).toEqual({ success: true, patch: { title: 'Debounce hook' } })
  })

  it('sends nothing when nothing changed', () => {
    expect(checkItemEdit(initial, initial)).toEqual({
      success: true,
      patch: {},
    })
  })

  it('sends an empty description and an empty tag list to clear them', () => {
    expect(
      checkItemEdit(initial, { ...initial, description: ' ', tags: '' }),
    ).toEqual({ success: true, patch: { description: '', tags: [] } })
  })

  it('checks a changed field', () => {
    expect(checkItemEdit(initial, { ...initial, title: '' })).toEqual({
      success: false,
      errors: { title: 'A title is required.' },
    })
  })

  it('lets an old fault in a field that was not touched stand', () => {
    const link: Item = {
      ...BASE,
      id: 'old',
      type: 'url',
      title: 'Old link',
      url: 'javascript:alert(1)',
      tags: [],
    }
    const values = itemFormValues(link)

    expect(checkItemEdit(values, { ...values, title: 'New' })).toEqual({
      success: true,
      patch: { title: 'New' },
    })
  })

  it('adds https:// to a changed address', () => {
    const link: Item = {
      ...BASE,
      id: 'docs',
      type: 'url',
      title: 'Docs',
      url: 'https://a.dev',
      tags: [],
    }
    const values = itemFormValues(link)

    expect(checkItemEdit(values, { ...values, url: 'b.dev' })).toEqual({
      success: true,
      patch: { url: 'https://b.dev' },
    })
  })
})

describe('collections on edit', () => {
  const initial = itemFormValues({ ...snippet, collectionIds: ['a', 'gone'] })

  it('is unchanged when only the order changed', () => {
    const values = { ...initial, collectionIds: ['gone', 'a'] }

    expect(isItemEditChanged(initial, values)).toBe(false)
    expect(checkItemEdit(initial, values)).toEqual({ success: true, patch: {} })
  })

  it('keeps an id no collection has when another is added', () => {
    const values = { ...initial, collectionIds: ['a', 'gone', 'b'] }

    expect(isItemEditChanged(initial, values)).toBe(true)
    expect(checkItemEdit(initial, values)).toEqual({
      success: true,
      patch: { collectionIds: ['a', 'gone', 'b'] },
    })
  })

  it('sends an empty list when the last one is taken away', () => {
    const values = { ...initial, collectionIds: [] }

    expect(checkItemEdit(initial, values)).toEqual({
      success: true,
      patch: { collectionIds: [] },
    })
  })

  it('counts a changed text field as a change too', () => {
    expect(isItemEditChanged(initial, initial)).toBe(false)
    expect(isItemEditChanged(initial, { ...initial, title: 'X' })).toBe(true)
  })
})
