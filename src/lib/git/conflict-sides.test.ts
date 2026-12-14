import { describe, expect, it } from 'vitest'

import { checkoutFlagFor, stageFor } from '@/lib/git/conflict-sides'
import type { GitOperation } from '@/lib/git/types'

// Measured on real Git. Never "correct" a row by reasoning

// What Git was doing, and the stage that holds this computer's version
const MEASURED: [GitOperation | null, 2 | 3][] = [
  // HEAD is our own branch; the other side is being applied on top of it.
  ['merge', 2],
  ['cherry-pick', 2],
  ['revert', 2],
  // HEAD is the upstream and our commits are what get replayed onto it.
  ['rebase', 3],
  // A failed autostash restore: no marker, but the sides are swapped
  [null, 3],
]

describe('stageFor', () => {
  it.each(MEASURED)('with %s, mine is stage %i', (operation, mineStage) => {
    expect(stageFor(operation, 'mine')).toBe(mineStage)
  })

  it.each(MEASURED)(
    'with %s, theirs is the other stage',
    (operation, mineStage) => {
      expect(stageFor(operation, 'theirs')).toBe(mineStage === 2 ? 3 : 2)
    },
  )

  it('never maps both sides to the same stage', () => {
    // The failure that would silently resolve every conflict to one side.
    for (const [operation] of MEASURED) {
      expect(stageFor(operation, 'mine')).not.toBe(
        stageFor(operation, 'theirs'),
      )
    }
  })
})

describe('checkoutFlagFor', () => {
  it('inverts against Git’s own flag names during a rebase', () => {
    // The same choice needs the opposite Git flag
    expect(checkoutFlagFor('merge', 'mine')).toBe('--ours')
    expect(checkoutFlagFor('rebase', 'mine')).toBe('--theirs')
  })

  it('treats a missing operation like a rebase, not like a merge', () => {
    // With `--ours` here, Keep mine would delete the user's uncommitted edits
    expect(checkoutFlagFor(null, 'mine')).toBe('--theirs')
    expect(checkoutFlagFor(null, 'theirs')).toBe('--ours')
  })

  it('agrees with stageFor by construction', () => {
    const operations: (GitOperation | null)[] = [
      'merge',
      'rebase',
      'cherry-pick',
      'revert',
      null,
    ]

    for (const operation of operations) {
      for (const side of ['mine', 'theirs'] as const) {
        const expected = stageFor(operation, side) === 2 ? '--ours' : '--theirs'
        expect(checkoutFlagFor(operation, side)).toBe(expected)
      }
    }
  })
})
