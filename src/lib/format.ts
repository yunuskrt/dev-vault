// Pass `plural` only when adding an "s" is wrong
export const pluralize = (
  count: number,
  singular: string,
  plural: string = `${singular}s`,
): string => `${count} ${count === 1 ? singular : plural}`

const SIZE_UNITS = ['KB', 'MB', 'GB']

// In steps of 1024, as the upload limit is counted
export const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`

  let value = bytes / 1024
  let unit = 0
  // Rounded first, or just under 1 MB would show as 1024 KB
  while (Math.round(value * 10) / 10 >= 1024 && unit < SIZE_UNITS.length - 1) {
    value /= 1024
    unit += 1
  }

  return `${Math.round(value * 10) / 10} ${SIZE_UNITS[unit]}`
}

const DATE_FORMAT = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
})

// Server only: another time zone in the browser would break hydration
export const formatDate = (isoDate: string): string =>
  DATE_FORMAT.format(new Date(isoDate))

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const MONTH = 30 * DAY
const YEAR = 365 * DAY

// Server only: the browser's clock differs and would break hydration
export const formatRelativeTime = (
  isoDate: string,
  now: number = Date.now(),
): string => {
  const elapsed = now - new Date(isoDate).getTime()

  if (Number.isNaN(elapsed) || elapsed < MINUTE) {
    return 'just now'
  }
  if (elapsed < HOUR) {
    return `${Math.floor(elapsed / MINUTE)}m ago`
  }
  if (elapsed < DAY) {
    return `${Math.floor(elapsed / HOUR)}h ago`
  }
  if (elapsed < MONTH) {
    return `${Math.floor(elapsed / DAY)}d ago`
  }
  if (elapsed < YEAR) {
    return `${Math.floor(elapsed / MONTH)}mo ago`
  }
  return `${Math.floor(elapsed / YEAR)}y ago`
}
