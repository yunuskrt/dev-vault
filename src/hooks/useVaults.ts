'use client'

import { createContext, useContext } from 'react'
import type { ShownVault } from '@/types/setup'

type Vaults = {
  // The one this page shows, also when `DEVVAULT_PATH` names it
  openName: string
  vaults: ShownVault[]
  // False while `DEVVAULT_PATH` is set, which would win over a switch
  canSwitch: boolean
}

export const VaultsContext = createContext<Vaults>({
  openName: '',
  vaults: [],
  canSwitch: false,
})

export const useVaults = (): Vaults => useContext(VaultsContext)
