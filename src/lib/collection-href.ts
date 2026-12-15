// No vault imports: cards and the drawer in the browser use this file

const PREFIX = '/collections/'

export const collectionHref = (id: string): string =>
  `${PREFIX}${encodeURIComponent(id)}`

// The page gets its param still encoded, so `my notes` would never match
export const collectionIdFromParam = (param: string): string => {
  try {
    return decodeURIComponent(param)
  } catch {
    return param
  }
}

// Null on any other page. The address may come encoded or not
export const collectionIdFromPath = (pathname: string): string | null => {
  const rest = pathname.startsWith(PREFIX) ? pathname.slice(PREFIX.length) : ''
  return rest ? collectionIdFromParam(rest) : null
}

export const isCollectionPage = (pathname: string, id: string): boolean =>
  collectionIdFromPath(pathname) === id
