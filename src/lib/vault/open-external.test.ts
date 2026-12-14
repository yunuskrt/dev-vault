import { EventEmitter } from 'node:events'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// Mocked, because the real call opens an app on the tester's machine

type FakeChild = EventEmitter & { unrefCalls: number; unref: () => void }

const spawned = vi.hoisted(
  () =>
    [] as {
      command: string
      args: string[]
      options: unknown
      child: FakeChild
    }[],
)

// Makes the next call fail
const nextChild = vi.hoisted(() => ({ fail: false }))

vi.mock('node:child_process', async (importOriginal) => {
  const { EventEmitter: Emitter } = await import('node:events')
  const actual = await importOriginal<typeof import('node:child_process')>()

  return {
    ...actual,
    spawn: (command: string, args: string[], options: unknown) => {
      const child = Object.assign(new Emitter(), {
        unrefCalls: 0,
        unref() {
          child.unrefCalls += 1
        },
      }) as FakeChild

      spawned.push({ command, args, options, child })

      // The real events come later too, after the listeners are added
      queueMicrotask(() => {
        if (nextChild.fail) child.emit('error', new Error('ENOENT'))
        else child.emit('spawn')
      })

      return child
    },
  }
})

const { openInDefaultApp } = await import('@/lib/vault/open-external')

const temporaryDirs: string[] = []
const realPlatform = process.platform

const pretendPlatform = (platform: NodeJS.Platform): void => {
  Object.defineProperty(process, 'platform', {
    value: platform,
    configurable: true,
  })
}

const makeVault = async (file = 'notes/docker.md'): Promise<string> => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'devvault-open-'))
  temporaryDirs.push(root)

  const target = path.join(root, file)
  await fs.mkdir(path.dirname(target), { recursive: true })
  await fs.writeFile(target, 'body\n', 'utf8')

  return root
}

beforeEach(() => {
  spawned.length = 0
  nextChild.fail = false
})

afterEach(async () => {
  pretendPlatform(realPlatform)
  await Promise.all(
    temporaryDirs
      .splice(0)
      .map((dir) => fs.rm(dir, { recursive: true, force: true })),
  )
})

describe('openInDefaultApp', () => {
  it('opens the resolved file and lets the child outlive the request', async () => {
    pretendPlatform('darwin')
    const root = await makeVault()

    await expect(
      openInDefaultApp(root, 'notes/docker.md'),
    ).resolves.toBeUndefined()

    expect(spawned).toHaveLength(1)
    expect(spawned[0].command).toBe('open')
    expect(spawned[0].args).toEqual([path.join(root, 'notes/docker.md')])
    expect(spawned[0].options).toEqual({ detached: true, stdio: 'ignore' })

    // Or the open editor would keep the server from exiting
    expect(spawned[0].child.unrefCalls).toBe(1)
  })

  it('never hands the filename to a shell', async () => {
    // One argument and no shell, or a crafted file name runs as a command
    pretendPlatform('darwin')
    const file = 'notes/a; echo pwned.md'
    const root = await makeVault(file)

    await openInDefaultApp(root, file)

    expect(spawned[0].args).toEqual([path.join(root, file)])
    expect(spawned[0].options).not.toHaveProperty('shell')
  })

  it('passes the empty title argument on Windows', async () => {
    // Without the empty title, Windows opens nothing
    pretendPlatform('win32')
    const root = await makeVault()

    await openInDefaultApp(root, 'notes/docker.md')

    expect(spawned[0].command).toBe('cmd')
    expect(spawned[0].args).toEqual([
      '/c',
      'start',
      '',
      path.join(root, 'notes/docker.md'),
    ])
  })

  it('uses xdg-open on Linux', async () => {
    pretendPlatform('linux')
    const root = await makeVault()

    await openInDefaultApp(root, 'notes/docker.md')

    expect(spawned[0].command).toBe('xdg-open')
  })

  it('says so plainly on a platform it cannot open files on', async () => {
    pretendPlatform('aix')
    const root = await makeVault()

    await expect(openInDefaultApp(root, 'notes/docker.md')).rejects.toThrow(
      /cannot open files on this platform/,
    )

    expect(spawned).toHaveLength(0)
  })

  it('reports a failed spawn instead of hanging', async () => {
    // Without an error handler the button would wait forever
    pretendPlatform('darwin')
    nextChild.fail = true
    const root = await makeVault()

    await expect(openInDefaultApp(root, 'notes/docker.md')).rejects.toThrow(
      /could not open that file/,
    )
  })

  it('keeps the absolute path out of every message it throws', async () => {
    pretendPlatform('darwin')
    nextChild.fail = true
    const root = await makeVault()

    const error = await openInDefaultApp(root, 'notes/docker.md').then(
      () => null,
      (thrown: unknown) => thrown as Error,
    )

    expect(error).not.toBeNull()
    expect(error?.message).not.toContain(root)
  })

  it('refuses a traversal before anything is spawned', async () => {
    // A later check would already have passed the outside file to the system
    pretendPlatform('darwin')
    const root = await makeVault()
    const outside = path.join(path.dirname(root), 'devvault-open-outside.txt')
    await fs.writeFile(outside, 'secret\n', 'utf8')

    try {
      await expect(
        openInDefaultApp(root, `../${path.basename(outside)}`),
      ).rejects.toThrow(/outside the vault/)

      expect(spawned).toHaveLength(0)
    } finally {
      await fs.rm(outside, { force: true })
    }
  })

  it('does not spawn for a file that is no longer there', async () => {
    pretendPlatform('darwin')
    const root = await makeVault()

    await expect(openInDefaultApp(root, 'notes/gone.md')).rejects.toThrow(
      /no longer in your vault/,
    )

    expect(spawned).toHaveLength(0)
  })
})
