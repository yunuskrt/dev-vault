// Once as the server starts, before a request reads OPENAI_API_KEY
export const register = async (): Promise<void> => {
  // Node-only code stays in these imports, or the Edge build warns
  if (process.env.NEXT_RUNTIME !== 'nodejs') return
  const { loadSettingsEnv } = await import('@/lib/vault/settings-env')
  const { keepOnReload } = await import('@/lib/keep-env-on-reload')
  const { warning, names } = loadSettingsEnv()
  if (warning) console.warn(warning)
  keepOnReload(names)
}
