import React from 'react'
import { pluralize } from '@/lib/format'

type Props = {
  behind: number
}

const NotPulledNote = ({ behind }: Props) => {
  return (
    <p className="text-sm text-warning-text">
      {pluralize(behind, 'commit')} from the remote{' '}
      {behind === 1 ? "isn't" : "aren't"} in this vault yet. Sync first to get{' '}
      {behind === 1 ? 'it' : 'them'}.
    </p>
  )
}

export default NotPulledNote
