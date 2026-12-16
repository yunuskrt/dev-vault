// Breaks one rule at a time and says whether its tests notice

import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

type Break = {
  name: string
  file: string
  find: string
  replace: string
  // Files or folders, as for `vitest run`
  tests: string[]
}

// The part of Vitest's JSON report that is used here
type Report = {
  numFailedTests: number
  numPassedTests: number
  testResults: { status: string }[]
}

type Result = { name: string; isCaught: boolean; text: string }

const ROOT = path.resolve(__dirname, '..')
const VITEST = path.join(ROOT, 'node_modules/vitest/vitest.mjs')
const LIMIT_MS = 120_000
const AT_ONCE = Math.max(2, Math.floor(os.availableParallelism() / 2))

const countOf = (text: string, part: string): number =>
  text.split(part).length - 1

const runTests = (broken: Break, report: string): Promise<boolean> =>
  new Promise((resolve) => {
    const child = spawn(
      process.execPath,
      [
        VITEST,
        'run',
        '--config=vitest.break.config.mts',
        '--bail=1',
        '--reporter=json',
        `--outputFile=${report}`,
        ...broken.tests,
      ],
      {
        cwd: ROOT,
        stdio: 'ignore',
        timeout: LIMIT_MS,
        env: { ...process.env, DEVVAULT_BREAK: JSON.stringify(broken) },
      },
    )
    child.once('error', () => resolve(false))
    child.once('exit', (_code, signal) => resolve(signal === null))
  })

const check = async (broken: Break, folder: string): Promise<Result> => {
  const result = (isCaught: boolean, text: string): Result => ({
    name: broken.name,
    isCaught,
    text,
  })

  const source = fs.readFileSync(path.join(ROOT, broken.file), 'utf8')
  const found = countOf(source, broken.find)
  if (found !== 1) return result(false, `NOT RUN: found ${found} times`)

  const report = path.join(fs.mkdtempSync(`${folder}/`), 'report.json')
  if (!(await runTests(broken, report))) return result(false, 'TOO SLOW')
  if (!fs.existsSync(report)) return result(false, 'NOT RUN: no report')

  const { numFailedTests, numPassedTests, testResults } = JSON.parse(
    fs.readFileSync(report, 'utf8'),
  ) as Report
  if (numFailedTests > 0) return result(true, 'caught')

  // Code that doesn't even load proves nothing about a test
  const hasUnloaded = testResults.some(({ status }) => status === 'failed')
  if (hasUnloaded) return result(false, 'NOT RUN: a test file did not load')
  if (numPassedTests === 0) return result(false, 'NOT RUN: no test found')
  return result(false, 'NOT CAUGHT')
}

const main = async (): Promise<void> => {
  const [list] = process.argv.slice(2)
  if (!list) throw new Error('Usage: npm run break -- <list.json>')

  const breaks = JSON.parse(fs.readFileSync(list, 'utf8')) as Break[]
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'devvault-break-'))
  const waiting = [...breaks]
  let missed = 0

  const work = async (): Promise<void> => {
    for (let next = waiting.shift(); next; next = waiting.shift()) {
      const { name, isCaught, text } = await check(next, folder)
      if (!isCaught) missed += 1
      console.log(`${isCaught ? '✓' : '✗'} ${name}: ${text}`)
    }
  }

  try {
    await Promise.all(Array.from({ length: AT_ONCE }, work))
  } finally {
    fs.rmSync(folder, { recursive: true, force: true })
  }

  console.log(`${breaks.length - missed} of ${breaks.length} caught.`)
  if (missed > 0) process.exitCode = 1
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error))
  process.exitCode = 1
})
