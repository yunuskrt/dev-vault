import React from 'react'

import DocsTable from '@/components/docs/mdx/DocsTable'
import { ITEM_TYPES, type ItemTypeLabel } from '@/lib/item-types'

type Props = {}

// By label; folders from the app's src/lib/vault/layout.ts
const DETAILS: Record<ItemTypeLabel, { holds: string; folder: string }> = {
  Snippet: { holds: 'Code, with its language', folder: 'snippets/' },
  Prompt: { holds: 'A prompt for an AI, in Markdown', folder: 'prompts/' },
  Note: { holds: 'Text in Markdown', folder: 'notes/' },
  Command: {
    holds: 'A command for the terminal, with its language',
    folder: 'commands/',
  },
  File: { holds: 'Any file, such as a PDF or a ZIP', folder: 'files/' },
  Image: {
    holds: 'A PNG, JPEG, GIF, WebP, AVIF, SVG or ICO image',
    folder: 'images/',
  },
  URL: { holds: 'A web address', folder: 'links/' },
}

const ItemTypeTable = ({}: Props) => {
  return (
    <DocsTable>
      <thead>
        <tr>
          <th>Type</th>
          <th>What it holds</th>
          <th>Folder</th>
        </tr>
      </thead>
      <tbody>
        {ITEM_TYPES.map(({ label, icon: Icon, color }) => (
          <tr key={label}>
            <td>
              <span className="flex items-center gap-2 font-medium whitespace-nowrap">
                {/* A colour from the app's data, as its own cards use */}
                <Icon
                  aria-hidden="true"
                  className="size-4 shrink-0"
                  style={{ color }}
                />
                {label}
              </span>
            </td>
            <td>{DETAILS[label].holds}</td>
            <td>
              <code className="whitespace-nowrap">{DETAILS[label].folder}</code>
            </td>
          </tr>
        ))}
      </tbody>
    </DocsTable>
  )
}

export default ItemTypeTable
