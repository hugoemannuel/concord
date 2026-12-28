import { create } from 'zustand'
import type { OpenPlugin } from '../lib/openPlugin'

/**
 * O plugin que a pessoa abriu e em que canal. Fica na memória, e não no endereço da tela: assim nenhum link de
 * fora abre um plugin com um canal que ela não escolheu.
 */
interface OpenPluginState {
  open: OpenPlugin | null
  show: (open: OpenPlugin) => void
  close: () => void
}

export const useOpenPluginStore = create<OpenPluginState>()((set) => ({
  open: null,
  show: (open) => set({ open }),
  close: () => set({ open: null })
}))
