import path from 'node:path'

import { mergeConfig, type Plugin } from 'vitest/config'

import config from './vitest.config.mjs'

// For scripts/break-code.ts: changes code in memory, never on disk

const { file, find, replace } = JSON.parse(process.env.DEVVAULT_BREAK ?? '{}')
const target = path.resolve(import.meta.dirname, file)

const breakCode: Plugin = {
  name: 'break-code',
  enforce: 'pre',
  transform: (code, id) =>
    path.resolve(id.split('?')[0]) === target
      ? code.split(find).join(replace)
      : undefined,
}

export default mergeConfig(config, { plugins: [breakCode] })
