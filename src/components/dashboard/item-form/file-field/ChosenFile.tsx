import React from 'react'
import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { isImageFile } from '@/lib/file-types'
import { formatFileSize } from '@/lib/format'
import FilePreview from '@/components/dashboard/item-form/file-field/FilePreview'

type Props = {
  file: File
  onRemove: () => void
}

const ChosenFile = ({ file, onRemove }: Props) => {
  return (
    <div className="flex flex-col items-center gap-3">
      {isImageFile(file.name) && (
        // A new file starts over, also after one that had no preview
        <FilePreview
          key={`${file.name}-${file.size}-${file.lastModified}`}
          file={file}
        />
      )}
      <div className="flex w-full items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium wrap-anywhere">{file.name}</p>
          <p className="text-sm text-muted-foreground">
            {formatFileSize(file.size)}
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={onRemove}>
          <X aria-hidden="true" />
          Remove
        </Button>
      </div>
    </div>
  )
}

export default ChosenFile
