type DroppedFile = { file: File } | { error: string }

// Null when nothing but text or a link was dropped
export const readDroppedFile = (data: DataTransfer): DroppedFile | null => {
  const entries = [...data.items].filter((item) => item.kind === 'file')

  // A folder comes as a file too, one that can't be read
  if (entries.some((item) => item.webkitGetAsEntry()?.isDirectory))
    return { error: "Folders can't be uploaded." }

  if (data.files.length > 1) return { error: 'Choose one file.' }

  const file = data.files[0]
  return file ? { file } : null
}

// All that can be known of the files while they are only held over
export const holdsFiles = (data: DataTransfer | null): boolean =>
  data?.types.includes('Files') ?? false
