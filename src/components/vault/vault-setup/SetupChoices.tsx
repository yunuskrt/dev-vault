'use client'

import React, { useId, useState } from 'react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import CloneVaultForm from '@/components/vault/vault-setup/CloneVaultForm'
import ConnectVaultForm from '@/components/vault/vault-setup/ConnectVaultForm'
import CreateVaultForm from '@/components/vault/vault-setup/CreateVaultForm'
import type { FolderUse } from '@/types/setup'

type Props = {
  // The saved vault can't be opened, so this sets up another one
  isAnother: boolean
}

const CHOICES: { use: FolderUse; label: string; description: string }[] = [
  {
    use: 'create',
    label: 'Create',
    description: 'A new vault in a new or empty folder, with Git.',
  },
  {
    use: 'connect',
    label: 'Use a folder',
    description: 'A vault that is on this computer already.',
  },
  {
    use: 'clone',
    label: 'Clone',
    description: 'A vault from another computer, through its Git address.',
  },
]

const isUse = (value: string): value is FolderUse =>
  CHOICES.some(({ use }) => use === value)

const SetupChoices = ({ isAnother }: Props) => {
  const idPrefix = useId()
  const [use, setUse] = useState<FolderUse>('create')
  // A choice can't change while one is being set up
  const [isWorking, setIsWorking] = useState(false)

  return (
    <section aria-labelledby={`${idPrefix}-heading`} className="space-y-3">
      <h2 id={`${idPrefix}-heading`} className="text-sm font-medium">
        {isAnother ? 'Or set up another vault' : 'Set up your vault'}
      </h2>
      <Tabs
        value={use}
        onValueChange={(next) => {
          if (!isWorking && isUse(next)) setUse(next)
        }}
        className="gap-4"
      >
        <TabsList
          aria-label="Where your vault comes from"
          className="w-full pointer-coarse:group-data-horizontal/tabs:h-13"
        >
          {CHOICES.map((choice) => (
            <TabsTrigger
              key={choice.use}
              value={choice.use}
              aria-disabled={isWorking && choice.use !== use}
            >
              {choice.label}
            </TabsTrigger>
          ))}
        </TabsList>
        {CHOICES.map((choice) => (
          <TabsContent
            key={choice.use}
            value={choice.use}
            className="space-y-4"
          >
            <p className="text-sm text-muted-foreground">
              {choice.description}
            </p>
            {choice.use === 'create' && (
              <CreateVaultForm
                idPrefix={`${idPrefix}-create`}
                onWorkingChange={setIsWorking}
              />
            )}
            {choice.use === 'connect' && (
              <ConnectVaultForm
                idPrefix={`${idPrefix}-connect`}
                onWorkingChange={setIsWorking}
              />
            )}
            {choice.use === 'clone' && (
              <CloneVaultForm
                idPrefix={`${idPrefix}-clone`}
                onWorkingChange={setIsWorking}
              />
            )}
          </TabsContent>
        ))}
      </Tabs>
    </section>
  )
}

export default SetupChoices
