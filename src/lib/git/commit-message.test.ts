import { describe, expect, it } from 'vitest'

import {
  buildBatchCommitMessage,
  buildCommitMessage,
} from '@/lib/git/commit-message'

describe('buildCommitMessage', () => {
  it('produces the three examples coding-standards.md specifies', () => {
    // The app and the CLI share this wording, so the exact text matters
    expect(buildCommitMessage('Add', 'note', 'Docker networking')).toBe(
      'Add note: Docker networking',
    )
    expect(buildCommitMessage('Update', 'snippet', 'pandas filter')).toBe(
      'Update snippet: pandas filter',
    )
    expect(buildCommitMessage('Delete', 'prompt', 'code review')).toBe(
      'Delete prompt: code review',
    )
  })

  it('names collections alongside item types', () => {
    expect(buildCommitMessage('Add', 'collection', 'React Patterns')).toBe(
      'Add collection: React Patterns',
    )
  })

  it('collapses whitespace so the subject stays one line', () => {
    // A line break would turn the rest of the title into the commit body
    expect(buildCommitMessage('Add', 'note', 'Docker\nnetworking  notes')).toBe(
      'Add note: Docker networking notes',
    )
    expect(buildCommitMessage('Add', 'note', '  padded  ')).toBe(
      'Add note: padded',
    )
  })

  it('truncates a long title rather than wrapping it', () => {
    const message = buildCommitMessage('Add', 'note', 'x'.repeat(200))

    expect(message.startsWith('Add note: ')).toBe(true)
    expect(message.endsWith('…')).toBe(true)
    expect(message).not.toContain('\n')
    // Subject stays inside Git's conventional bound plus the prefix.
    expect(message.length).toBeLessThanOrEqual('Add note: '.length + 60)
  })

  it('leaves a title that already fits completely alone', () => {
    const title = 'A title of exactly reasonable length'
    expect(buildCommitMessage('Update', 'command', title)).toBe(
      `Update command: ${title}`,
    )
  })
})

describe('buildBatchCommitMessage', () => {
  it('counts files, singular and plural', () => {
    expect(buildBatchCommitMessage(1)).toBe('Update vault: 1 file')
    expect(buildBatchCommitMessage(4)).toBe('Update vault: 4 files')
    expect(buildBatchCommitMessage(0)).toBe('Update vault: 0 files')
  })
})
