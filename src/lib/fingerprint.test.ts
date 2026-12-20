import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { fingerprint } from '@scripts/fingerprint'

let root: string

const write = (file: string, text: string): void => {
  const target = path.join(root, file)
  fs.mkdirSync(path.dirname(target), { recursive: true })
  fs.writeFileSync(target, text)
}

beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'devvault-fingerprint-'))
  execFileSync('git', ['init', '-q'], { cwd: root })
  write('.gitignore', 'node_modules\n.env.local\n')
  write('src/a.ts', 'one')
  write('src/b.ts', 'two')
  execFileSync('git', ['add', '.'], { cwd: root })
})

afterEach(() => fs.rmSync(root, { recursive: true, force: true }))

describe('fingerprint', () => {
  it('stays the same while nothing changes', () => {
    expect(fingerprint(root)).toBe(fingerprint(root))
  })

  it.each<[string, () => void]>([
    ['a file is edited', () => write('src/a.ts', 'changed')],
    ['an edit keeps the length', () => write('src/a.ts', 'eno')],
    ['a file that Git does not know is added', () => write('src/c.ts', '')],
    ['a file is deleted', () => fs.rmSync(path.join(root, 'src/a.ts'))],
    [
      'a file is renamed',
      () =>
        fs.renameSync(path.join(root, 'src/a.ts'), path.join(root, 'src/z.ts')),
    ],
    [
      'text moves from one file to the next',
      () => {
        write('src/a.ts', 'onet')
        write('src/b.ts', 'wo')
      },
    ],
    [
      'other packages are installed',
      () => write('node_modules/.package-lock.json', '{}'),
    ],
  ])('changes when %s', (_what, change) => {
    const before = fingerprint(root)
    change()
    expect(fingerprint(root)).not.toBe(before)
  })

  it('is the same before and after a commit', () => {
    const commit = (): void => {
      const who = ['-c', 'user.name=Test', '-c', 'user.email=test@example.com']
      execFileSync('git', ['add', '--all'], { cwd: root })
      execFileSync('git', [...who, 'commit', '-qm', 'Test'], { cwd: root })
    }
    commit()
    fs.rmSync(path.join(root, 'src/a.ts'))
    write('src/b.ts', 'changed')
    write('src/c.ts', 'new')

    const before = fingerprint(root)
    commit()
    expect(fingerprint(root)).toBe(before)
  })

  it('leaves out what no check reads', () => {
    const before = fingerprint(root)
    write('context/notes.md', 'A note')
    write('.claude/settings.json', '{}')
    write('site/src/app/page.tsx', 'The website')
    expect(fingerprint(root)).toBe(before)
  })
})
