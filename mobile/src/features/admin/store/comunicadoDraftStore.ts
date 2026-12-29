import { create } from 'zustand'
import { useAuthStore } from '../../auth/store/authStore'
import type { ComunicadoAccount } from '../api/envios/comunicados'
import type { ComunicadoAudience, ComunicadoDraft } from '../lib/envios/comunicado'

export interface ComunicadoDraftState {
  draft: ComunicadoDraft
  setText: (text: string) => void
  setAudience: (audience: ComunicadoAudience) => void
  pick: (account: ComunicadoAccount) => void
  unpick: (id: string) => void
  /** O texto (aparado) que acabou de chegar na própria DM. */
  markTested: (text: string) => void
}

const EMPTY: ComunicadoDraft = { text: '', testedText: null, audience: 'all', picked: [] }

/**
 * O texto, para quem vai e o que já foi testado. Fica fora da tela porque, no
 * celular, conferir o teste na DM fecha o painel: na volta, tudo continua escrito.
 */
export const useComunicadoDraftStore = create<ComunicadoDraftState>()((set) => {
  const patch = (change: (d: ComunicadoDraft) => Partial<ComunicadoDraft>): void => set(({ draft }) => ({ draft: { ...draft, ...change(draft) } }))
  return {
    draft: EMPTY,
    setText: (text) => patch(() => ({ text })),
    setAudience: (audience) => patch(() => ({ audience })),
    pick: (account) => patch((d) => (d.picked.some((a) => a.id === account.id) ? {} : { picked: [...d.picked, account] })),
    unpick: (id) => patch((d) => ({ picked: d.picked.filter((a) => a.id !== id) })),
    markTested: (testedText) => patch(() => ({ testedText }))
  }
})

// Outra conta não herda o rascunho desta.
useAuthStore.subscribe((now, before) => {
  if (now.user?.id !== before.user?.id) useComunicadoDraftStore.setState({ draft: EMPTY })
})
