// Bundles the CLI into dist/cli.js, which the package's bin loads

import path from 'node:path'

import { build, type Plugin } from 'esbuild'

const ROOT = path.resolve(__dirname, '..')

export const CLI_BUNDLE = path.join(ROOT, 'dist', 'cli.js')

// Without --conditions=react-server the real module throws on import
const emptyServerOnly: Plugin = {
  name: 'empty-server-only',
  setup: (builder) => {
    builder.onResolve({ filter: /^server-only$/ }, () => ({
      path: 'server-only',
      namespace: 'empty',
    }))
    builder.onLoad({ filter: /.*/, namespace: 'empty' }, () => ({
      contents: '',
    }))
  },
}

export const buildCli = async (): Promise<void> => {
  await build({
    entryPoints: [path.join(ROOT, 'src', 'cli', 'index.ts')],
    outfile: CLI_BUNDLE,
    bundle: true,
    platform: 'node',
    // CommonJS keeps `__dirname`; Node 22.12 can `require` ES modules
    format: 'cjs',
    target: 'node22.12',
    // npm installs them; only our own code goes in the bundle
    packages: 'external',
    tsconfig: path.join(ROOT, 'tsconfig.json'),
    plugins: [emptyServerOnly],
    logLevel: 'warning',
  })
}

if (require.main === module) {
  buildCli().catch((error: unknown) => {
    console.error(error)
    process.exit(1)
  })
}
