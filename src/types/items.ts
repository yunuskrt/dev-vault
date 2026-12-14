export type ItemView = 'grid' | 'list'

// What Git holds of an item's files, before a delete
export type ItemGitState = 'saved' | 'changed' | 'new' | 'unknown'
