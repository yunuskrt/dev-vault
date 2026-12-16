import readline from 'node:readline'

import type { Output } from '@/cli/output'

export type Ask = (question: string) => Promise<string>

// Ctrl+C or Ctrl+D at a question
export class CancelledError extends Error {}

type Terminal = {
  input: NodeJS.ReadableStream
  output: NodeJS.WritableStream
}

// Open only while it asks, or Git gets neither Ctrl+C nor a typed password
export const createAsk =
  ({ input, output }: Terminal): Ask =>
  (question) =>
    new Promise((resolve, reject) => {
      const reader = readline.createInterface({ input, output })
      const cancel = () => {
        // The cursor is still behind the question
        output.write('\n')
        reject(new CancelledError())
      }

      reader.once('close', cancel)
      reader.question(question, (answer) => {
        reader.off('close', cancel)
        reader.close()
        resolve(answer.trim())
      })
    })

export const confirm = async (
  ask: Ask,
  output: Output,
  question: string,
  isYesByDefault: boolean,
): Promise<boolean> => {
  for (;;) {
    const hint = isYesByDefault ? 'Y/n' : 'y/N'
    const answer = (await ask(`${question} [${hint}]: `)).toLowerCase()

    if (!answer) return isYesByDefault
    if (answer === 'y' || answer === 'yes') return true
    if (answer === 'n' || answer === 'no') return false
    output.error('Answer y or n.')
  }
}
