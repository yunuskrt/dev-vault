import {
  File,
  FileArchive,
  FileCode,
  FileHeadphone,
  FileImage,
  FilePlay,
  FileSpreadsheet,
  FileText,
  type LucideIcon,
} from 'lucide-react'
import { extensionOf, isImageFile } from '@/lib/file-types'
import { languageForFile, PLAIN_TEXT } from '@/lib/languages'

export type FileKind =
  | 'archive'
  | 'audio'
  | 'code'
  | 'image'
  | 'spreadsheet'
  | 'text'
  | 'video'
  | 'other'

const KIND_BY_EXTENSION: Record<string, FileKind> = {
  '.7z': 'archive',
  '.gz': 'archive',
  '.rar': 'archive',
  '.tar': 'archive',
  '.tgz': 'archive',
  '.zip': 'archive',
  '.m4a': 'audio',
  '.mp3': 'audio',
  '.wav': 'audio',
  '.heic': 'image',
  '.csv': 'spreadsheet',
  '.numbers': 'spreadsheet',
  '.tsv': 'spreadsheet',
  '.xls': 'spreadsheet',
  '.xlsx': 'spreadsheet',
  '.doc': 'text',
  '.docx': 'text',
  '.log': 'text',
  '.markdown': 'text',
  '.md': 'text',
  '.pages': 'text',
  '.pdf': 'text',
  '.rtf': 'text',
  '.txt': 'text',
  '.mov': 'video',
  '.mp4': 'video',
  '.webm': 'video',
}

export const fileKind = (name: string): FileKind => {
  const kind = KIND_BY_EXTENSION[extensionOf(name)]
  if (kind) return kind
  if (isImageFile(name)) return 'image'

  return languageForFile(name) === PLAIN_TEXT ? 'other' : 'code'
}

export const FILE_ICONS: Record<FileKind, LucideIcon> = {
  archive: FileArchive,
  audio: FileHeadphone,
  code: FileCode,
  image: FileImage,
  spreadsheet: FileSpreadsheet,
  text: FileText,
  video: FilePlay,
  other: File,
}
