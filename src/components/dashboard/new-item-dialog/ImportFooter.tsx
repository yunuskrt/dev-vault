'use client'

import React from 'react'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { FileImport } from '@/hooks/useFileImport'
import { pluralize } from '@/lib/format'

type Props = {
  importer: FileImport
  onCancel: () => void
}

const ImportFooter = ({ importer, onCancel }: Props) => {
  const { isRunning, readyCount: ready } = importer

  return (
    <>
      {isRunning ? (
        <Button variant="outline" onClick={importer.stop}>
          Stop
        </Button>
      ) : (
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
      )}
      <Button disabled={isRunning || ready === 0} onClick={importer.start}>
        {isRunning && <Loader2 className="animate-spin" />}
        {isRunning
          ? 'Importing…'
          : ready > 1
            ? `Import ${pluralize(ready, 'file')}`
            : 'Import'}
      </Button>
    </>
  )
}

export default ImportFooter
