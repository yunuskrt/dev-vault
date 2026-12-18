'use client'

import React, { useState } from 'react'
import ActionGroup from '@/components/dashboard/command-palette/ActionGroup'
import CollectionGroup from '@/components/dashboard/command-palette/CollectionGroup'
import ItemGroup from '@/components/dashboard/command-palette/ItemGroup'
import PageGroup from '@/components/dashboard/command-palette/PageGroup'
import VaultGroup from '@/components/dashboard/command-palette/VaultGroup'
import { Command, CommandInput, CommandList } from '@/components/ui/command'
import { useCollectionOptions } from '@/hooks/useCollectionOptions'
import { useGitPanel } from '@/hooks/useGitPanel'
import { goToItem } from '@/hooks/useItemParam'
import { useItemSearch } from '@/hooks/useItemSearch'
import { useNavigate } from '@/hooks/useNavigate'
import { usePaletteMark } from '@/hooks/usePaletteMark'
import { useSwitchVault } from '@/hooks/useSwitchVault'
import { useVaults } from '@/hooks/useVaults'
import {
  ADD_VAULT_HREF,
  findEntries,
  findVaultEntries,
  itemValue,
  toActionRow,
  type PaletteActionId,
} from '@/lib/command-palette/entries'
import { paletteMessages } from '@/lib/command-palette/messages'
import { focusMain } from '@/lib/focus-main'
import { pluralize } from '@/lib/format'
import type { SidebarNav } from '@/types/dashboard'

type Props = {
  types: SidebarNav['types']
  onAction: (id: PaletteActionId) => void
  // Closes the palette, then runs it
  onRun: (action: () => void) => void
}

const PalettePanel = ({ types, onAction, onRun }: Props) => {
  const navigation = useNavigate()
  const gitPanel = useGitPanel()
  const options = useCollectionOptions()
  const [query, setQuery] = useState('')
  const { state, search, waitForAnswer } = useItemSearch()

  const entries = findEntries(query, types, options)
  const { collections, pages } = entries
  const actions = entries.actions.map((row) => toActionRow(row, gitPanel))
  const items = state.status === 'done' ? state.results : []
  const { vaults: listed, canSwitch } = useVaults()
  const switchVault = useSwitchVault()
  const vaults = findVaultEntries(query, listed, canSwitch)

  const rowCount =
    actions.length +
    collections.length +
    pages.length +
    vaults.length +
    items.length
  const messages = paletteMessages(state, query, rowCount > 0)
  const { marked, isFirst, setChosen, inputRef, listRef } = usePaletteMark({
    query,
    values: [
      ...actions.filter((row) => !row.isDisabled).map((row) => row.value),
      ...collections.map((row) => row.value),
      ...pages.map((row) => row.value),
      ...vaults.map((row) => row.value),
      ...items.map((item) => itemValue(item.id)),
    ],
  })

  const change = (next: string) => {
    setQuery(next)
    search(next)
  }

  const openItem = (id: string) => onRun(() => goToItem(navigation, id))

  // The items on screen can still belong to the text before
  const waitForItem = (): boolean => {
    const isItem = items.some((item) => itemValue(item.id) === marked)
    // An action, a collection or a page never waits
    if (marked && !isItem) return false

    return waitForAnswer((found) => {
      const chosen = found.find((item) => itemValue(item.id) === marked)
      const item = (isFirst ? undefined : chosen) ?? found.at(0)
      if (item) openItem(item.id)
    })
  }

  const openPage = (href: string) =>
    onRun(() => {
      // It stays while the page changes, so Tab goes on from the new page
      focusMain()
      navigation.push(href, { source: 'palette' })
    })

  return (
    <Command
      // The name of the search box, for a screen reader
      label="Search items, collections, pages and actions"
      loop
      shouldFilter={false}
      // Its Ctrl+K would move the mark
      vimBindings={false}
      value={marked}
      onValueChange={setChosen}
      onKeyDown={(event) => {
        if (event.key !== 'Enter' || event.nativeEvent.isComposing) return
        // Still held down from opening the palette, or too early
        if (event.repeat || waitForItem()) event.preventDefault()
      }}
    >
      <CommandInput
        ref={inputRef}
        value={query}
        onChange={(event) => change(event.target.value)}
        placeholder="Search, or run a command…"
      />
      <CommandList
        ref={listRef}
        label="Results"
        // Keeps the focus in the search box
        onMouseDown={(event) => event.preventDefault()}
      >
        <ActionGroup
          actions={actions}
          onRun={(id) => onRun(() => onAction(id))}
        />
        <CollectionGroup collections={collections} onOpen={openPage} />
        <PageGroup pages={pages} onOpen={openPage} />
        <VaultGroup
          vaults={vaults}
          onOpen={(vault) => onRun(() => void switchVault.open(vault))}
          onAdd={() => openPage(ADD_VAULT_HREF)}
        />
        <ItemGroup results={items} message={messages.items} onOpen={openItem} />
        {messages.empty && (
          <p className="px-4 py-6 text-center text-sm wrap-anywhere text-muted-foreground">
            {messages.empty}
          </p>
        )}
      </CommandList>
      <p role="status" className="sr-only">
        {query.trim() &&
          (messages.items ?? messages.empty ?? pluralize(rowCount, 'result'))}
      </p>
    </Command>
  )
}

export default PalettePanel
