import { execFileSync, spawn } from 'node:child_process'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'

import {
  CAN_SEND_CTRL_C,
  killTree,
  OWN_GROUP,
  sendCtrlC,
} from '@scripts/process-tree'

import { expect, test } from './fixtures'
import { PROJECT_ROOT } from './support/environment'
import { cardLink, openNewItem, sidebar, visit } from './support/pages'

// Empty, not left out: .env.local would then name the real vault
test.use({
  appEnv: async ({ vault }, provide) =>
    provide({ ...vault.env, DEVVAULT_PATH: '' }),
})

test('sets up a vault, which the app then opens', async ({
  page,
  vault,
  appEnv,
}) => {
  const folder = path.join(path.dirname(vault.root), 'made-by-init')
  const run = (cwd: string, program: string, ...args: string[]): string =>
    execFileSync(program, args, { cwd, env: appEnv, encoding: 'utf8' })

  await page.goto('/')
  await expect(
    page.getByRole('heading', { name: 'No vault configured' }),
  ).toBeVisible()
  await expect(page.getByText('devvault init', { exact: true })).toBeVisible()

  const printed = run(
    PROJECT_ROOT,
    process.execPath,
    '--import',
    'tsx',
    '--conditions=react-server',
    'src/cli/index.ts',
    'init',
    folder,
  )
  expect(printed).toContain(`✓ Created a vault in ${folder}`)

  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(
    page.getByRole('heading', { name: 'Dashboard', level: 1 }),
  ).toBeVisible()

  await visit(page, '/items/note')
  const dialog = await openNewItem(page, 'Note')
  await dialog.getByLabel('Title').fill('First note')
  await dialog.getByRole('textbox', { name: 'Content' }).fill('Hello')
  await dialog.getByRole('button', { name: 'Save' }).click()

  await expect(cardLink(page, 'First note')).toBeVisible()
  expect(run(folder, 'git', 'status', '--short')).toBe(
    'A  notes/first-note.md\n',
  )
})

test('devvault use opens another vault, which a running app shows', async ({
  page,
  vault,
  appEnv,
}) => {
  const devvault = (...args: string[]): string =>
    execFileSync(
      process.execPath,
      [
        '--import',
        'tsx',
        '--conditions=react-server',
        'src/cli/index.ts',
        ...args,
      ],
      { cwd: PROJECT_ROOT, env: appEnv, encoding: 'utf8' },
    )
  const second = path.join(path.dirname(vault.root), 'second')

  devvault('init', vault.root)
  devvault('init', second)
  expect(devvault('vaults')).toContain(`* second`)

  await visit(page, '/items/note')
  await expect(cardLink(page, 'Docker networking notes')).toHaveCount(0)

  expect(devvault('use', vault.root)).toContain('✓ Opened vault:')
  await page.reload()
  await expect(cardLink(page, 'Docker networking notes')).toBeVisible()

  devvault('use', 'second')
  await page.reload()
  await expect(cardLink(page, 'Docker networking notes')).toHaveCount(0)
})

const START_LIMIT_MS = 30_000

// Free now; nothing else on this computer is likely to take it meanwhile
const freePort = (): Promise<number> =>
  new Promise((resolve, reject) => {
    const server = net.createServer()
    server.once('error', reject)
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as net.AddressInfo
      server.close(() => resolve(port))
    })
  })

const isFree = (port: number): Promise<boolean> =>
  new Promise((resolve) => {
    const server = net.createServer()
    server.once('error', () => resolve(false))
    server.listen(port, '127.0.0.1', () => server.close(() => resolve(true)))
  })

test('starts the app with devvault start, and Ctrl+C stops it', async ({
  page,
  vault,
  consoleErrors,
}) => {
  const port = await freePort()
  // Through npm, in its own group, as a person runs it in a terminal
  const cli = spawn(
    'npm',
    ['run', '-s', 'devvault', '--', 'start', '--no-open', '--port', `${port}`],
    {
      cwd: PROJECT_ROOT,
      env: vault.env,
      stdio: ['ignore', 'pipe', 'pipe'],
      // npm is a `.cmd` file there, which only a shell can start
      shell: process.platform === 'win32',
      ...OWN_GROUP,
    },
  )
  if (cli.pid === undefined) throw new Error('npm did not start')
  const { pid } = cli
  let printed = ''
  cli.stdout.on('data', (chunk: Buffer) => (printed += chunk.toString()))
  cli.stderr.on('data', (chunk: Buffer) => (printed += chunk.toString()))
  const exited = new Promise<number | string | null>((resolve) =>
    cli.once('exit', (code, signal) => resolve(code ?? signal)),
  )

  try {
    await expect
      .poll(() => printed, { timeout: START_LIMIT_MS })
      .toContain(`DevVault is running at http://127.0.0.1:${port}`)
    // Without the start: a folder in the home folder is shown with `~`
    const shown = path.relative(os.tmpdir(), vault.root)
    expect(printed).toContain(`${shown}, from DEVVAULT_PATH`)

    const ping = await fetch(`http://127.0.0.1:${port}/api/ping`)
    expect(ping.status).toBe(204)
    await page.goto(`http://127.0.0.1:${port}/`)
    await expect(
      page.getByRole('heading', { name: 'Dashboard', level: 1 }),
    ).toBeVisible()

    expect(consoleErrors).toEqual([])

    if (CAN_SEND_CTRL_C) {
      // It reaches the whole group: npm passes it on a second time
      sendCtrlC(pid)
      // Linux: the shell of npm dies of it, and npm then ends the same way
      expect([0, 'SIGINT']).toContain(await exited)
      expect(printed).toContain('DevVault stopped.')
      expect(printed).not.toContain('✗')
      expect(await isFree(port)).toBe(true)
    }
  } finally {
    if (cli.exitCode === null && cli.signalCode === null) killTree(pid)
    await exited
    // The open page may still ask the server that we have just stopped
    const others = consoleErrors.filter(
      (error) => !error.includes('ERR_CONNECTION_REFUSED'),
    )
    consoleErrors.splice(0, consoleErrors.length, ...others)
  }
})

test.describe('with the vault open in the app', () => {
  test.use({ appEnv: async ({ vault }, provide) => provide(vault.env) })

  test('syncs what the app saved with devvault sync', async ({
    page,
    vault,
    other,
  }) => {
    await visit(page, '/items/note')
    const dialog = await openNewItem(page, 'Note')
    await dialog.getByLabel('Title').fill('Written in the app')
    await dialog.getByRole('textbox', { name: 'Content' }).fill('Hello')
    await dialog.getByRole('button', { name: 'Save' }).click()
    await expect(cardLink(page, 'Written in the app')).toBeVisible()

    const printed = execFileSync(
      process.execPath,
      [
        '--import',
        'tsx',
        '--conditions=react-server',
        'src/cli/index.ts',
        'sync',
        '-m',
        'From the terminal',
      ],
      { cwd: PROJECT_ROOT, env: vault.env, encoding: 'utf8', timeout: 30_000 },
    )
    expect(printed).toContain('✓ Committed 1 file.')
    expect(printed).toContain('✓ Pushed 1 commit.')

    other.git('pull')
    expect(other.git('log', '-1', '--format=%s')).toBe('From the terminal')
    expect(other.has('notes/written-in-the-app.md')).toBe(true)

    await page.reload()
    await expect(sidebar(page)).toContainText('Synced')
  })
})
