// The vault this page was drawn for. Set by the dashboard, as it renders

type ShownVault = {
  key: string
  // A server action, passed in so this file stays free of server code
  readOpenKey: () => Promise<string | null>
}

let shown: ShownVault | null = null

export const showVault = (next: ShownVault | null): void => {
  shown = next
}

export const shownVaultKey = (): string | null => shown?.key ?? null

// True once another vault was opened, such as from the terminal
export const isShownVaultStale = async (): Promise<boolean> => {
  if (!shown) return false
  const { key, readOpenKey } = shown

  try {
    return (await readOpenKey()) !== key
  } catch {
    // No answer: the action itself then says that DevVault is gone
    return false
  }
}

// A full load, so nothing the page holds from the old vault stays
export const reloadAtDashboard = (): void => {
  window.location.assign(new URL('/', window.location.href))
}
