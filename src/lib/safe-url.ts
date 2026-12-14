const WEB_PROTOCOLS = new Set(['http:', 'https:'])

// Vault content can hold `javascript:` and `file:`, which must not open
export const isWebUrl = (value: string): boolean => {
  try {
    return WEB_PROTOCOLS.has(new URL(value).protocol)
  } catch {
    return false
  }
}
