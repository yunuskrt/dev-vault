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

// The address may come encoded or not, so both are decoded the same way
export const isCollectionPage = (pathname: string, id: string): boolean =>
  pathname.startsWith(PREFIX) &&
  collectionIdFromParam(pathname.slice(PREFIX.length)) === id
