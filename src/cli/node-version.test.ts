import { describe, expect, it } from 'vitest'

import { nodeVersionProblem } from '@/../bin/node-version'

describe('nodeVersionProblem', () => {
  it.each(['22.12.0', '22.22.3', '23.0.0', '24.1.2'])(
    'accepts Node %s',
    (version) => {
      expect(nodeVersionProblem(version)).toBeNull()
    },
  )

  it.each(['22.11.0', '22.0.0', '20.19.4', '18.20.0'])(
    'refuses Node %s, naming both versions',
    (version) => {
      expect(nodeVersionProblem(version)).toBe(
        `DevVault needs Node.js 22.12 or newer, and this is ${version}. Install a newer Node.js, then run this again.`,
      )
    },
  )
})
