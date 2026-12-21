import { create } from 'zustand'
import { ApiError } from '../../../shared/api/client'
import { showToast } from '../../../shared/store/toastStore'
import { fetchTypingStyle, saveTypingStyle, type TypingStyleSettings } from '../api/typingStyle'
import { draftFrom, draftPayload, type TypingStyleDraft } from '../lib/typingStyleDraft'

// O "digitando" da conta em Configurações → Perfis: o que está salvo e o
// rascunho da tela. saved null: não carregou, ou o servidor ainda não tem a rota.

interface TypingStyleState {
  saved: TypingStyleSettings | null
  draft: TypingStyleDraft | null
  saving: boolean
  error: string | null
  load: () => Promise<void>
  change: (patch: Partial<TypingStyleDraft>) => void
  save: () => Promise<void>
}

const EMPTY = { saved: null, draft: null, saving: false, error: null }

/** O motivo que o servidor deu (400) ou, em qualquer outra falha, o pedido de tentar de novo. */
function refusal(err: unknown): string {
  return err instanceof ApiError && err.status === 400 ? err.message : 'tente de novo daqui a pouco'
}

/** O salvo de agora. O que a pessoa mudou enquanto salvava (o rascunho já não é `sent`) continua na tela. */
const adopted =
  (saved: TypingStyleSettings, sent: TypingStyleDraft | null) =>
  (s: TypingStyleState): Partial<TypingStyleState> => ({ saved, draft: s.draft === sent ? draftFrom(saved) : s.draft })

export const useTypingStyleStore = create<TypingStyleState>()((set, get) => ({
  ...EMPTY,

  load: async () => {
    set(EMPTY)
    try {
      set(adopted(await fetchTypingStyle(), null))
    } catch (err) {
      console.error('[typingStyle] load error:', err)
    }
  },

  change: (patch) => set((s) => ({ error: null, draft: s.draft && { ...s.draft, ...patch } })),

  save: async () => {
    const { draft } = get()
    if (!draft) return
    set({ saving: true, error: null })
    try {
      set(adopted(await saveTypingStyle(draftPayload(draft)), draft))
      showToast.success('Pronto! É assim que os outros vão ver.')
    } catch (err) {
      set({ error: refusal(err) })
    } finally {
      set({ saving: false })
    }
  }
}))
