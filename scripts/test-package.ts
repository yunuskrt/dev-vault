// Packs DevVault, installs it in a temp folder and runs it from there

import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'

import packageJson from '../package.json'
import { buildPackage } from './build-package'
import { readEnvFiles } from './env-files'
import { checkFileList, findLeaks, splitSecrets } from './package-checks'

const ROOT = path.resolve(__dirname, '..')

const LIMIT_MS = { pack: 120_000, install: 300_000, command: 60_000 }

type Packed = {
  filename: string
  size: number
  unpackedSize: number
  files: { path: string }[]
}

type Ran = { code: number | null; out: string }

const fail = (message: string): never => {
  throw new Error(message)
}

const megabytes = (bytes: number): string => `${(bytes / 1e6).toFixed(1)} MB`

const run = (
  program: string,
  args: string[],
  options: { cwd: string; env?: NodeJS.ProcessEnv; timeout: number },
): Ran => {
  const result = spawnSync(program, args, { encoding: 'utf8', ...options })
  if (result.error) throw result.error
  return { code: result.status, out: `${result.stdout}${result.stderr}` }
}

const expectRan = (ran: Ran, what: string): string => {
  if (ran.code !== 0) throw new Error(`${what} failed:\n${ran.out}`)
  return ran.out
}

const pack = (into: string): Packed => {
  const out = expectRan(
    run(
      'npm',
      ['pack', '--ignore-scripts', '--json', '--pack-destination', into],
      {
        cwd: ROOT,
        timeout: LIMIT_MS.pack,
      },
    ),
    'npm pack',
  )
  const [packed] = JSON.parse(out) as Packed[]
  return packed
}

const checkFiles = (packed: Packed): void => {
  const paths = packed.files.map((file) => file.path)
  const { missing, forbidden } = checkFileList(paths)
  if (missing.length > 0) throw new Error(`Missing: ${missing.join(', ')}`)
  if (forbidden.length > 0) {
    throw new Error(`Must not ship: ${forbidden.slice(0, 10).join(', ')}`)
  }
  console.log(
    `✓ ${paths.length} files, ${megabytes(packed.size)} packed, ${megabytes(packed.unpackedSize)} unpacked`,
  )
}

const filesUnder = (folder: string): string[] =>
  fs
    .readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.join(entry.parentPath, entry.name))

const secretValues = (): string[] => {
  const tracked = expectRan(
    run('git', ['ls-files', '-z'], { cwd: ROOT, timeout: LIMIT_MS.command }),
    'git ls-files',
  )
    .split('\0')
    .filter(Boolean)
    .map((file) => path.join(ROOT, file))
    .filter((file) => fs.existsSync(file))
    .map((file) => fs.readFileSync(file))
  const { search, skipped } = splitSecrets(readEnvFiles(ROOT), tracked)
  if (skipped.length > 0) {
    const names = skipped.join(', ')
    console.log(`  Not searched, as the repository holds them: ${names}`)
  }
  return search
}

const scanContents = (unpacked: string): void => {
  const files = filesUnder(unpacked).map((file) => ({
    name: path.relative(unpacked, file),
    bytes: fs.readFileSync(file),
  }))
  const leaking = findLeaks(files, secretValues())
  const withPath = findLeaks(files, [ROOT])

  if (leaking.length > 0) {
    throw new Error(`A value from the .env files is in: ${leaking.join(', ')}`)
  }
  console.log('✓ No value from the .env files is in the package')
  if (withPath.length > 0) {
    console.log(
      `! ${withPath.length} files hold this project's path, such as ${withPath.slice(0, 5).join(', ')}`,
    )
  }
}

// What the installed copy may see: nothing of this project or computer
const cleanEnv = (base: string): NodeJS.ProcessEnv => {
  const inherited = Object.entries(process.env).filter(
    ([name]) => !/^(DEVVAULT_|OPENAI_|GIT_|npm_)/i.test(name),
  )
  const gitConfig = path.join(base, 'gitconfig')
  fs.writeFileSync(
    gitConfig,
    '[user]\n  name = Package Tester\n  email = t@example.com\n[credential]\n  helper =\n[init]\n  defaultBranch = main\n',
  )
  return {
    ...Object.fromEntries(inherited),
    NODE_ENV: 'production',
    DEVVAULT_HOME: path.join(base, 'home'),
    DEVVAULT_PATH: '',
    OPENAI_API_KEY: '',
    GIT_CONFIG_GLOBAL: gitConfig,
    GIT_CONFIG_NOSYSTEM: '1',
  }
}

// The bin link as npm made it, or the package's file run by another Node
const commandOf = (prefix: string): string[] => {
  const link = path.join(prefix, 'bin', 'devvault')
  const node = process.env.DEVVAULT_TEST_NODE?.trim()
  return node ? [node, link] : [link]
}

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

const waitFor = async (
  check: () => boolean,
  what: string,
  limit = LIMIT_MS.command,
): Promise<void> => {
  const until = Date.now() + limit
  while (!check()) {
    if (Date.now() > until) throw new Error(`Timed out waiting for ${what}.`)
    await new Promise((resolve) => setTimeout(resolve, 250))
  }
}

// In its own group, so Ctrl+C reaches it as it does from a terminal
const checkStart = async (
  command: string[],
  options: { cwd: string; env: NodeJS.ProcessEnv },
): Promise<void> => {
  const port = await freePort()
  const [program, ...rest] = command
  const app = spawn(
    program,
    [...rest, 'start', '--no-open', '--port', `${port}`],
    { ...options, detached: true, stdio: ['ignore', 'pipe', 'pipe'] },
  )
  let printed = ''
  let exitCode: number | null | undefined
  app.stdout.on('data', (chunk: Buffer) => (printed += chunk.toString()))
  app.stderr.on('data', (chunk: Buffer) => (printed += chunk.toString()))
  app.once('exit', (code) => (exitCode = code))
  const group = -(app.pid ?? fail('start did not run'))

  try {
    await waitFor(
      () => printed.includes('DevVault is running') || exitCode !== undefined,
      'the app to answer',
    )
    if (exitCode !== undefined) throw new Error(`start stopped:\n${printed}`)
    const base = `http://127.0.0.1:${port}`
    const ping = await fetch(`${base}/api/ping`)
    if (ping.status !== 204) throw new Error(`/api/ping gave ${ping.status}.`)
    if (!(await (await fetch(base)).text()).includes('Dashboard')) {
      throw new Error('The dashboard did not open.')
    }
    process.kill(group, 'SIGINT')
    await waitFor(() => exitCode !== undefined, 'the app to stop')
    if (exitCode !== 0 || !printed.includes('DevVault stopped.')) {
      throw new Error(`Ctrl+C gave ${exitCode}:\n${printed}`)
    }
    if (!(await isFree(port))) throw new Error(`Port ${port} is still taken.`)
    console.log('✓ start answered, opened the dashboard and stopped on Ctrl+C')
  } finally {
    if (exitCode === undefined) process.kill(group, 'SIGKILL')
  }
}

const checkCommands = async (base: string, prefix: string): Promise<void> => {
  const env = cleanEnv(base)
  const cwd = path.join(base, 'work')
  const vault = path.join(base, 'vault')
  fs.mkdirSync(cwd)
  const [program, ...rest] = commandOf(prefix)
  const devvault = (...args: string[]): string =>
    expectRan(
      run(program, [...rest, ...args], { cwd, env, timeout: LIMIT_MS.command }),
      `devvault ${args.join(' ')}`,
    )
  const git = (...args: string[]): string =>
    expectRan(run('git', args, { cwd, env, timeout: LIMIT_MS.command }), 'git')

  const version = devvault('--version').trim()
  if (version !== packageJson.version) throw new Error(`--version: ${version}`)
  devvault('init', vault)
  const node = process.env.DEVVAULT_TEST_NODE?.trim() || 'node'
  const nodeVersion = run(node, ['--version'], {
    cwd,
    timeout: LIMIT_MS.command,
  }).out.trim()
  console.log(`✓ --version and init ran on Node ${nodeVersion}`)

  await checkStart([program, ...rest], { cwd, env })

  git('init', '--bare', path.join(base, 'remote.git'))
  git('-C', vault, 'remote', 'add', 'origin', path.join(base, 'remote.git'))
  fs.mkdirSync(path.join(vault, 'notes'), { recursive: true })
  fs.writeFileSync(path.join(vault, 'notes', 'from-the-package.md'), 'Hi.\n')
  const synced = devvault('sync')
  if (!synced.includes('Committed 1 file.') || !synced.includes('Pushed')) {
    throw new Error(`sync printed:\n${synced}`)
  }
  git('--git-dir', path.join(base, 'remote.git'), 'log', '-1')
  console.log('✓ sync committed the note and pushed it')
}

const main = async (): Promise<void> => {
  if (process.platform === 'win32') {
    throw new Error('test:package runs on macOS and Linux for now.')
  }
  const base = fs.realpathSync(
    fs.mkdtempSync(path.join(os.tmpdir(), 'devvault-package-')),
  )
  let isPassed = false
  try {
    await buildPackage()
    fs.mkdirSync(path.join(base, 'unpacked'))
    const packed = pack(base)
    checkFiles(packed)
    const tarball = path.join(base, packed.filename)
    expectRan(
      run('tar', ['-xzf', tarball, '-C', path.join(base, 'unpacked')], {
        cwd: base,
        timeout: LIMIT_MS.pack,
      }),
      'tar',
    )
    scanContents(path.join(base, 'unpacked'))

    const prefix = path.join(base, 'prefix')
    const installArgs = ['install', '--global', '--prefix', prefix, tarball]
    const quiet = ['--prefer-offline', '--no-audit', '--no-fund']
    expectRan(
      run('npm', [...installArgs, ...quiet], {
        cwd: base,
        timeout: LIMIT_MS.install,
      }),
      'npm install',
    )
    console.log('✓ Installed in a temp folder')

    await checkCommands(base, prefix)
    isPassed = true
    console.log('✓ The package installs and runs.')
  } finally {
    if (isPassed) fs.rmSync(base, { recursive: true, force: true })
    else console.log(`Kept for a look: ${base}`)
  }
}

main().catch((error: unknown) => {
  console.error(`✗ ${error instanceof Error ? error.message : String(error)}`)
  process.exit(1)
})
