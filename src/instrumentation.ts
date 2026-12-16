type NextEnv = {
  updateInitialEnv?: (env: Record<string, string | undefined>) => void
}

// Or `npm run dev` drops them when it reloads an edited `.env.local`
const keepOnReload = (names: string[]): void => {
  if (names.length === 0) return
  try {
    const { createRequire } = process.getBuiltinModule('node:module')
    // Next's own copy: a bundled one would hold a separate, unused state
    const load = createRequire(`${process.cwd()}/package.json`)
    const { updateInitialEnv } = load('@next/env') as NextEnv
    updateInitialEnv?.(
      Object.fromEntries(names.map((name) => [name, process.env[name]])),
    )
  } catch {
    // Only a dev reload would lose them; the server itself has them
  }
}

// Once as the server starts, before a request reads OPENAI_API_KEY
export const register = async (): Promise<void> => {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return
  const { loadSettingsEnv } = await import('@/lib/vault/settings-env')
  const { warning, names } = loadSettingsEnv()
  if (warning) console.warn(warning)
  keepOnReload(names)
}
