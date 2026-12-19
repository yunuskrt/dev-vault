// Packs DevVault, installs it in a temp folder and runs it from there

import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'

import { Client } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'

import packageJson from '../package.json'
import { buildPackage } from './build-package'
import { readEnvFiles } from './env-files'
import {
  buildPaths,
  checkFileList,
  findLeaks,
  splitSecrets,
} from './package-checks'
import { CAN_SEND_CTRL_C, killTree, OWN_GROUP, sendCtrlC } from './process-tree'

const ROOT = path.resolve(__dirname, '..')

const IS_WINDOWS = process.platform === 'win32'

// GitHub's Windows is slow: the whole test took over five minutes
const LIMIT_MS = { pack: 120_000, install: 600_000, command: 60_000 }

type Packed = {
  filename: string
  size: number
  unpackedSize: number
  files: { path: string }[]
}

type Ran = { code: number | null; out: string; stdout: string }

// A path of the app, and a text it must show
type PageCheck = [string, string]

const DASHBOARD: PageCheck[] = [['/', 'Dashboard']]

// Only the settings file can have set these two
const FROM_SETTINGS_FILE: PageCheck[] = [
  ['/settings', 'From DEVVAULT_PATH'],
  ['/settings', 'Key set'],
]

// Nothing listens here, so the fake key can't reach OpenAI
const NO_OPENAI = 'http://127.0.0.1:9/v1'

const fail = (message: string): never => {
  throw new Error(message)
}

const megabytes = (bytes: number): string => `${(bytes / 1e6).toFixed(1)} MB`

// A timeout alone doesn't say which command was too slow
const explain = (
  error: NodeJS.ErrnoException,
  command: string[],
  { timeout }: { timeout: number },
): Error =>
  error.code === 'ETIMEDOUT'
    ? new Error(`Not done after ${timeout / 1000} s: ${command.join(' ')}`)
    : error

const run = (
  program: string,
  args: string[],
  options: { cwd: string; env?: NodeJS.ProcessEnv; timeout: number },
): Ran => {
  const result = spawnSync(program, args, { encoding: 'utf8', ...options })
  if (result.error) throw explain(result.error, [program, ...args], options)
  const { status, stdout, stderr } = result
  return { code: status, out: `${stdout}${stderr}`, stdout }
}

const expectRan = (ran: Ran, what: string): string => {
  if (ran.code !== 0) throw new Error(`${what} failed:\n${ran.out}`)
  return ran.out
}

// npm's own file: Windows starts `npm.cmd` only through a shell
const runNpm = (
  args: string[],
  options: { cwd: string; timeout: number },
): Ran => {
  const cli = process.env.npm_execpath
  return cli
    ? run(process.execPath, [cli, ...args], options)
    : run('npm', args, options)
}

const pack = (into: string): Packed => {
  const ran = runNpm(
    ['pack', '--ignore-scripts', '--json', '--pack-destination', into],
    { cwd: ROOT, timeout: LIMIT_MS.pack },
  )
  expectRan(ran, 'npm pack')
  // npm's warnings go to stderr, and would break the JSON
  const [packed] = JSON.parse(ran.stdout) as Packed[]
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
  const withPath = findLeaks(files, buildPaths([ROOT, os.homedir()]))

  if (leaking.length > 0) {
    throw new Error(`A value from the .env files is in: ${leaking.join(', ')}`)
  }
  console.log('✓ No value from the .env files is in the package')
  if (withPath.length > 0) {
    throw new Error(
      `${withPath.length} files hold a path of this computer, such as ${withPath.slice(0, 5).join(', ')}`,
    )
  }
  console.log('✓ No path of this computer is in the package')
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

// npm leaves out `lib` on Windows
const installedIn = (prefix: string): string =>
  path.join(
    prefix,
    ...(IS_WINDOWS ? [] : ['lib']),
    'node_modules',
    packageJson.name,
  )

// The bin link as npm made it, or the package's file run by another Node
const commandOf = (prefix: string): string[] => {
  const node = process.env.DEVVAULT_TEST_NODE?.trim()
  // A link there is a `.cmd` file: checkWindowsLink runs that one
  if (IS_WINDOWS) {
    const file = path.join(installedIn(prefix), 'bin', 'devvault.js')
    return [node || process.execPath, file]
  }
  const link = path.join(prefix, 'bin', 'devvault')
  return node ? [node, link] : [link]
}

// What a person types there. Only a shell can start it
const checkWindowsLink = (
  prefix: string,
  options: { cwd: string; env: NodeJS.ProcessEnv },
): void => {
  const link = path.join(prefix, 'devvault.cmd')
  const { status, stdout, stderr, error } = spawnSync(`"${link}" --version`, {
    ...options,
    shell: true,
    encoding: 'utf8',
    timeout: LIMIT_MS.command,
  })
  if (error) throw error
  if (status !== 0 || stdout.trim() !== packageJson.version) {
    throw new Error(`devvault.cmd --version printed:\n${stdout}${stderr}`)
  }
  console.log('✓ devvault.cmd runs')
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
  check: () => boolean | Promise<boolean>,
  what: string,
  limit = LIMIT_MS.command,
): Promise<void> => {
  const until = Date.now() + limit
  while (!(await check())) {
    if (Date.now() > until) throw new Error(`Timed out waiting for ${what}.`)
    await new Promise((resolve) => setTimeout(resolve, 250))
  }
}

const expectPages = async (base: string, pages: PageCheck[]): Promise<void> => {
  for (const [page, text] of pages) {
    if (!(await (await fetch(`${base}${page}`)).text()).includes(text)) {
      throw new Error(`${page} did not show "${text}".`)
    }
  }
}

// In its own group, so Ctrl+C reaches it as it does from a terminal
const checkStart = async (
  command: string[],
  options: { cwd: string; env: NodeJS.ProcessEnv },
  pages: PageCheck[],
): Promise<void> => {
  const port = await freePort()
  const [program, ...rest] = command
  const app = spawn(
    program,
    [...rest, 'start', '--no-open', '--port', `${port}`],
    { ...options, ...OWN_GROUP, stdio: ['ignore', 'pipe', 'pipe'] },
  )
  let printed = ''
  let exitCode: number | null | undefined
  app.stdout.on('data', (chunk: Buffer) => (printed += chunk.toString()))
  app.stderr.on('data', (chunk: Buffer) => (printed += chunk.toString()))
  app.once('exit', (code) => (exitCode = code))
  const pid = app.pid ?? fail('start did not run')

  try {
    await waitFor(
      () => printed.includes('DevVault is running') || exitCode !== undefined,
      'the app to answer',
    )
    if (exitCode !== undefined) throw new Error(`start stopped:\n${printed}`)
    const base = `http://127.0.0.1:${port}`
    const ping = await fetch(`${base}/api/ping`)
    if (ping.status !== 204) throw new Error(`/api/ping gave ${ping.status}.`)
    await expectPages(base, pages)
    if (CAN_SEND_CTRL_C) sendCtrlC(pid)
    else killTree(pid)
    await waitFor(() => exitCode !== undefined, 'the app to stop')
    if (
      CAN_SEND_CTRL_C &&
      (exitCode !== 0 || !printed.includes('DevVault stopped.'))
    ) {
      throw new Error(`Ctrl+C gave ${exitCode}:\n${printed}`)
    }
    await waitFor(() => isFree(port), `port ${port} to be free`, 5_000)
    const how = CAN_SEND_CTRL_C ? 'stopped on Ctrl+C' : 'was ended'
    console.log(`✓ start served ${pages[0][0]} and ${how}`)
  } finally {
    if (exitCode === undefined) killTree(pid)
  }
}

const isAnswering = async (base: string): Promise<boolean> => {
  try {
    return (await fetch(`${base}/api/ping`)).ok
  } catch {
    return false
  }
}

// Without the CLI, so the app must read the settings file itself
const checkAppAlone = async (
  prefix: string,
  env: NodeJS.ProcessEnv,
): Promise<void> => {
  const root = installedIn(prefix)
  const next = createRequire(path.join(root, 'package.json')).resolve(
    'next/dist/bin/next',
  )
  const node = process.env.DEVVAULT_TEST_NODE?.trim() || process.execPath
  const port = await freePort()
  const app = spawn(node, [next, 'start', '-H', '127.0.0.1', '-p', `${port}`], {
    cwd: root,
    env,
    stdio: ['ignore', 'ignore', 'pipe'],
  })
  let printed = ''
  let exitCode: number | null | undefined
  app.stderr.on('data', (chunk: Buffer) => (printed += chunk.toString()))
  app.once('exit', (code) => (exitCode = code))
  const base = `http://127.0.0.1:${port}`

  try {
    const until = Date.now() + LIMIT_MS.command
    while (!(await isAnswering(base))) {
      if (exitCode !== undefined) throw new Error(`next start:\n${printed}`)
      if (Date.now() > until) throw new Error('next start did not answer.')
      await new Promise((resolve) => setTimeout(resolve, 250))
    }
    await expectPages(base, FROM_SETTINGS_FILE)
    console.log('✓ The app alone read DEVVAULT_PATH and the key from the file')
  } finally {
    if (exitCode === undefined) app.kill('SIGTERM')
    await waitFor(() => exitCode !== undefined, 'next start to stop')
  }
}

// The installed copy has no .env.local, so the file is all there is
const checkSettingsFile = async (
  command: string[],
  options: { cwd: string; env: NodeJS.ProcessEnv },
  prefix: string,
  vault: string,
): Promise<void> => {
  const home = options.env.DEVVAULT_HOME ?? fail('No DEVVAULT_HOME')
  fs.writeFileSync(
    path.join(home, '.env'),
    `DEVVAULT_PATH=${vault}\nOPENAI_API_KEY=sk-fake-for-tests\n`,
  )
  const env: NodeJS.ProcessEnv = { ...options.env, OPENAI_BASE_URL: NO_OPENAI }
  delete env.DEVVAULT_PATH
  delete env.OPENAI_API_KEY

  await checkStart(command, { cwd: options.cwd, env }, FROM_SETTINGS_FILE)
  await checkAppAlone(prefix, env)
}

const withLimit = <T>(work: Promise<T>, what: string): Promise<T> =>
  Promise.race([
    work,
    new Promise<never>((_, reject) =>
      setTimeout(
        () => reject(new Error(`${what} took over a minute`)),
        LIMIT_MS.command,
      ).unref(),
    ),
  ])

type ToolText = { isError?: boolean; content: { text?: string }[] }

// As an AI tool runs it: any stray line on stdout breaks the protocol
const checkMcp = async (
  command: string[],
  options: { cwd: string; env: NodeJS.ProcessEnv },
): Promise<void> => {
  const [program, ...rest] = command
  const transport = new StdioClientTransport({
    command: program,
    args: [...rest, 'mcp'],
    cwd: options.cwd,
    env: Object.fromEntries(
      Object.entries(options.env).flatMap(([name, value]) =>
        value === undefined ? [] : [[name, value]],
      ),
    ),
    stderr: 'ignore',
  })
  const problems: string[] = []
  transport.onerror = (error) => problems.push(String(error))
  const client = new Client({ name: 'package-test', version: '1.0.0' })
  const call = async (name: string, args: object): Promise<ToolText> => {
    const result = (await client.callTool({
      name,
      arguments: { ...args },
    })) as ToolText
    if (result.isError) throw new Error(`${name}: ${result.content[0]?.text}`)
    return result
  }

  try {
    await withLimit(client.connect(transport), 'devvault mcp')
    await withLimit(
      call('create_item', {
        type: 'note',
        title: 'Saved by an AI tool',
        content: 'Written through devvault mcp.',
      }),
      'create_item',
    )
    const found = await withLimit(
      call('search_items', { query: 'written through' }),
      'search_items',
    )
    if (!found.content[0]?.text?.includes('saved-by-an-ai-tool')) {
      throw new Error(`search_items found:\n${found.content[0]?.text}`)
    }
    const read = await withLimit(
      call('get_item', { id: 'saved-by-an-ai-tool' }),
      'get_item',
    )
    if (!read.content[0]?.text?.includes('Written through devvault mcp.')) {
      throw new Error(`get_item read:\n${read.content[0]?.text}`)
    }
  } finally {
    await client.close()
  }
  if (problems.length > 0) {
    throw new Error(`devvault mcp broke the protocol:\n${problems.join('\n')}`)
  }
  console.log('✓ mcp saved a note over stdio, then found and read it')
}

// By names only: Windows shows a temp folder under home as `~\…`
const checkVaults = (
  devvault: (...args: string[]) => string,
  base: string,
): void => {
  const openName = (): string | undefined =>
    devvault('vaults').match(/^\* (\S+)/m)?.[1]

  devvault('init', path.join(base, 'second'))
  const listed = devvault('vaults')
  if (openName() !== 'second' || !/^ {2}vault /m.test(listed)) {
    throw new Error(`vaults printed:\n${listed}`)
  }
  for (const name of ['vault', 'second', 'vault']) {
    devvault('use', name)
    if (openName() !== name) throw new Error(`use ${name} left another open`)
  }
  console.log('✓ vaults listed two vaults, and use switched and back')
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
  if (IS_WINDOWS) checkWindowsLink(prefix, { cwd, env })
  devvault('init', vault)
  const node = process.env.DEVVAULT_TEST_NODE?.trim() || 'node'
  const nodeVersion = run(node, ['--version'], {
    cwd,
    timeout: LIMIT_MS.command,
  }).out.trim()
  console.log(`✓ --version and init ran on Node ${nodeVersion}`)

  await checkStart([program, ...rest], { cwd, env }, DASHBOARD)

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

  await checkMcp([program, ...rest], { cwd, env })
  checkVaults(devvault, base)

  await checkSettingsFile([program, ...rest], { cwd, env }, prefix, vault)
}

const main = async (): Promise<void> => {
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
      // Short names: one `tar` on Windows reads `C:` as another computer
      run('tar', ['-xzf', packed.filename, '-C', 'unpacked'], {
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
      runNpm([...installArgs, ...quiet], {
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
    if (isPassed) {
      // Windows can keep a folder busy: rmSync would not try that again
      const options = { recursive: true, force: true, maxRetries: 10 }
      await fs.promises.rm(base, options)
    } else console.log(`Kept for a look: ${base}`)
  }
}

// On the run's page, as GitHub shows the log only after a login
const annotate = (message: string): void => {
  const oneLine = message.replaceAll('%', '%25').replace(/\r?\n/g, '%0A')
  console.log(`::error title=Package test::${oneLine}`)
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error)
  console.error(`✗ ${message}`)
  if (process.env.GITHUB_ACTIONS) annotate(message)
  process.exit(1)
})
