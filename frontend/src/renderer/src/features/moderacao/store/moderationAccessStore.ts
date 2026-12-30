import { create } from 'zustand'
import { fetchModerationAccess } from '../api/direct'

interface ModerationAccessState {
  canPunish: boolean
  canGrant: boolean
  load: () => Promise<void>
  reset: () => void
}

const NONE = { canPunish: false, canGrant: false }

// Resposta que saiu antes de trocar de conta (ou de um pedido mais novo) é descartada.
let revision = 0

/** Se a conta é do time ou moderadora global (ADR 0160). O servidor confere de novo em cada ação. */
export const useModerationAccessStore = create<ModerationAccessState>()((set) => ({
  ...NONE,
  load: async () => {
    const mine = ++revision
    try {
      const access = await fetchModerationAccess()
      if (mine === revision) set({ canPunish: access.can_punish, canGrant: access.can_grant })
    } catch {
      // Sem rede ou servidor antigo: fica com o que tinha.
    }
  },
  reset: () => {
    revision++
    set(NONE)
  }
}))
