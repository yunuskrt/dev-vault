import { randomUUID } from 'node:crypto'
import os from 'node:os'
import path from 'node:path'

// Never the user's own `~/.devvault`. The folder doesn't exist at first
process.env.DEVVAULT_HOME = path.join(
  os.tmpdir(),
  `devvault-home-${randomUUID()}`,
)

// Wins over the system's settings, and simple-git lets it through
process.env.GIT_CONFIG_GLOBAL = path.join(
  import.meta.dirname,
  'vitest.gitconfig',
)
