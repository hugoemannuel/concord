import * as SecureStore from 'expo-secure-store'
import { create } from 'zustand'
import type { WsEvent } from '../../../shared/api/ws'
import { showToast } from '../../../shared/store/toastStore'
import { getServerLayout, saveServerLayout } from '../api/serverLayout'
import type { RailLayoutItem } from '../lib/serverRailLayout'

// Adaptado do desktop (serverLayoutStore.ts): a ordem e as pastas do trilho são da conta; aberta ou recolhida, do aparelho.

const KEY = 'salinha-rail-collapsed-folders'

interface ServerLayoutState {
  items: RailLayoutItem[]
  collapsedFolders: Record<string, boolean>
  hydrate: () => Promise<void>
  load: () => Promise<void>
  /** Muda na hora; se o servidor recusar, volta como estava e avisa. */
  save: (items: RailLayoutItem[]) => Promise<void>
  toggleFolder: (folderId: string) => void
  handleWsEvent: (event: WsEvent) => void
  reset: () => void
}

/** Cada gravação e cada saída da conta: só a resposta da última vale. */
let turn = 0

export const useServerLayoutStore = create<ServerLayoutState>()((set, get) => ({
  items: [],
  collapsedFolders: {},

  hydrate: async () => {
    try {
      const saved = JSON.parse((await SecureStore.getItemAsync(KEY)) ?? 'null') as Record<string, boolean> | null
      if (saved) set({ collapsedFolders: saved })
    } catch {
      // sem Keystore: as pastas começam abertas
    }
  },

  load: async () => {
    const mine = turn
    try {
      const items = await getServerLayout()
      if (mine === turn) set({ items })
    } catch {
      // sem rede: a ordem de antes (ou a da lista) continua
    }
  },

  save: async (items) => {
    const previous = get().items
    const mine = ++turn
    set({ items })
    try {
      const saved = await saveServerLayout(items)
      if (mine === turn) set({ items: saved })
    } catch {
      if (mine !== turn) return
      set({ items: previous })
      showToast('Não foi possível salvar a ordem dos servidores.', 'error')
    }
  },

  toggleFolder: (folderId) => {
    const collapsedFolders = { ...get().collapsedFolders, [folderId]: !get().collapsedFolders[folderId] }
    set({ collapsedFolders })
    SecureStore.setItemAsync(KEY, JSON.stringify(collapsedFolders)).catch(() => undefined)
  },

  handleWsEvent: (event) => {
    if (event.type !== 'server:layout') return
    const items = (event.payload as { items?: RailLayoutItem[] } | undefined)?.items
    if (Array.isArray(items)) set({ items })
  },

  reset: () => {
    turn++
    set({ items: [] })
  }
}))
