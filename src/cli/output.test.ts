import { PassThrough } from 'node:stream'

import { afterEach, describe, expect, it, vi } from 'vitest'

import { createOutput, ignoreClosedPipe } from '@/cli/output'

const makeStream = (isTTY: boolean) => {
  const stream = {
    isTTY,
    text: '',
    write: (text: string) => {
      stream.text += text
    },
  }
  return stream
}

const writeAll = (isTTY: boolean) => {
  const stdout = makeStream(isTTY)
  const stderr = makeStream(isTTY)
  const output = createOutput(stdout, stderr)
  output.info('info')
  output.success('success')
  output.warning('warning')
  output.error('error')
  return { stdout: stdout.text, stderr: stderr.text }
}

afterEach(() => vi.unstubAllEnvs())

describe('createOutput', () => {
  it('keeps warnings and errors out of a file, and uses no color there', () => {
    expect(writeAll(false)).toEqual({
      stdout: 'info\n✓ success\n',
      stderr: '! warning\n✗ error\n',
    })
  })

  it('colors only the sign in a terminal', () => {
    vi.stubEnv('NO_COLOR', '')
    expect(writeAll(true)).toEqual({
      stdout: 'info\n\u001b[32m✓\u001b[39m success\n',
      stderr: '\u001b[33m!\u001b[39m warning\n\u001b[31m✗\u001b[39m error\n',
    })
  })

  it('never colors with NO_COLOR', () => {
    vi.stubEnv('NO_COLOR', '1')
    expect(writeAll(true)).toEqual(writeAll(false))
  })
})

describe('ignoreClosedPipe', () => {
  const failWith = (code: string): (() => void) => {
    const stream = new PassThrough()
    ignoreClosedPipe(stream)
    return () => stream.emit('error', Object.assign(new Error(code), { code }))
  }

  it('lets a run go on when its reader has closed', () => {
    expect(failWith('EPIPE')).not.toThrow()
  })

  it('still fails on any other write error', () => {
    expect(failWith('EIO')).toThrow('EIO')
  })
})
