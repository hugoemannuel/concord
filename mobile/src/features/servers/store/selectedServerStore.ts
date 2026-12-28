import { create } from 'zustand'
import { readSavedJson, writeSavedJson } from '../../../shared/lib/savedJson'

const KEY = 'salinha.selected-server'

interface SelectedServerState {
  /** Servidor aberto no trilho; null = a área de DMs (ícone do topo). */
  serverId: string | null
  /** A pessoa já escolheu alguma vez: aí null é "estou nas DMs"; antes disso é "nada escolhido". */
  chosen: boolean
  /** A escolha da pessoa: vale também na próxima abertura. */
  select: (serverId: string | null) => void
  /** Com a lista já carregada: mantém a escolha que ainda existe (as DMs inclusive); sem escolha, o primeiro servidor. */
  ensureSelection: (serverIds: string[]) => void
  /** Saiu da conta: a próxima começa sem escolha. */
  reset: () => void
}

const NONE = { serverId: null, chosen: false } as const

function savedChoice(): Pick<SelectedServerState, 'serverId' | 'chosen'> {
  const saved = readSavedJson(KEY) as { serverId?: unknown } | null
  if (typeof saved?.serverId === 'string') return { serverId: saved.serverId, chosen: true }
  return saved?.serverId === null ? { serverId: null, chosen: true } : NONE
}

export const useSelectedServerStore = create<SelectedServerState>()((set, get) => ({
  ...savedChoice(),
  select: (serverId) => {
    set({ serverId, chosen: true })
    writeSavedJson(KEY, { serverId })
  },
  ensureSelection: (serverIds) => {
    const { serverId, chosen } = get()
    if (serverId === null ? chosen : serverIds.includes(serverId)) return
    set({ serverId: serverIds[0] ?? null, chosen: false })
  },
  reset: () => {
    set(NONE)
    writeSavedJson(KEY, null)
  }
}))
