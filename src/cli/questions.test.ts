import { PassThrough } from 'node:stream'

import { describe, expect, it } from 'vitest'

import type { Output } from '@/cli/output'
import { CancelledError, confirm, createAsk } from '@/cli/questions'

const makeTerminal = () => {
  const input = new PassThrough()
  const output = new PassThrough()
  return { input, output, ask: createAsk({ input, output }) }
}

describe('createAsk', () => {
  it('shows the question and gives the answer without spaces', async () => {
    const { input, output, ask } = makeTerminal()
    const answer = ask('Folder: ')
    input.write('  ~/vault \n')

    expect(await answer).toBe('~/vault')
    expect(String(output.read())).toBe('Folder: ')
  })

  it('asks again on the same terminal, and leaves no listener', async () => {
    const { input, ask } = makeTerminal()
    for (const text of ['one', 'two']) {
      const answer = ask('? ')
      input.write(`${text}\n`)
      expect(await answer).toBe(text)
    }
    expect(input.listenerCount('keypress')).toBe(0)
    expect(input.isPaused()).toBe(true)
  })

  it('is cancelled when the input ends, on a line of its own', async () => {
    const { input, output, ask } = makeTerminal()
    const answer = ask('Folder: ')
    input.end()

    await expect(answer).rejects.toBeInstanceOf(CancelledError)
    expect(String(output.read())).toBe('Folder: \n')
  })
})

describe('confirm', () => {
  const run = async (answers: string[], isYesByDefault: boolean) => {
    const questions: string[] = []
    const errors: string[] = []
    const output: Output = {
      info: () => {},
      success: () => {},
      warning: () => {},
      error: (text) => errors.push(text),
    }
    const ask = async (question: string) => {
      questions.push(question)
      return answers.shift() ?? ''
    }
    const result = await confirm(ask, output, 'Sure?', isYesByDefault)
    return { result, questions, errors }
  }

  it.each([
    ['', true, true],
    ['', false, false],
    ['Y', false, true],
    ['yes', false, true],
    ['n', true, false],
    ['No', true, false],
  ])('takes "%s" with the default %s as %s', async (typed, byDefault, want) => {
    expect((await run([typed], byDefault)).result).toBe(want)
  })

  it('shows the default, and asks again after anything else', async () => {
    const { result, questions, errors } = await run(['maybe', 'y'], false)

    expect(result).toBe(true)
    expect(questions).toEqual(['Sure? [y/N]: ', 'Sure? [y/N]: '])
    expect(errors).toEqual(['Answer y or n.'])
  })
})
