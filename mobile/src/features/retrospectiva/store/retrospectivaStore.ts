import { create } from 'zustand'
import { showToast } from '../../../shared/store/toastStore'
import { fetchRetro, fetchRetroWindow, type RetroReport, type RetroStory } from '../api/retrospectiva'

interface RetrospectivaState {
  /** Está aberta para esta pessoa: a entrada aparece. */
  available: boolean
  /** Só o time vê, antes de abrir para todos. */
  preview: boolean
  year: number
  /** A história na tela; null = fechada. */
  story: RetroStory | null
  loading: boolean
  /** Pergunta ao servidor se a janela está aberta. */
  check: () => Promise<void>
  show: () => Promise<void>
  hide: () => void
  reset: () => void
}

const INITIAL = { available: false, preview: false, year: 0, story: null, loading: false }

const isStory = (r: RetroReport): r is RetroReport & RetroStory => r.open && r.title !== undefined

/** O anúncio é para quando abre de verdade, não para a conferência do time. */
export const announcesRetro = (s: Pick<RetrospectivaState, 'available' | 'preview'>): boolean => s.available && !s.preview

/** A história está na tela, ou a caminho dela. */
export const isWatching = (s: Pick<RetrospectivaState, 'story' | 'loading'>): boolean => s.loading || s.story !== null

export const useRetrospectivaStore = create<RetrospectivaState>()((set, get) => {
  /** Muda a cada troca de conta: a resposta que chega depois é da conta antiga. */
  let session = 0

  const load = async (): Promise<void> => {
    const mine = session
    try {
      const report = await fetchRetro()
      if (mine !== session) return
      if (isStory(report)) set({ story: report, year: report.year })
      else {
        set({ available: false })
        showToast('A retrospectiva já fechou.', 'error')
      }
    } catch {
      if (mine === session) showToast('Não deu para montar a sua retrospectiva. Tente de novo em instantes.', 'error')
    }
  }

  return {
    ...INITIAL,

    check: async () => {
      const mine = session
      try {
        const { open, preview, year } = await fetchRetroWindow()
        if (mine === session) set({ available: open, preview, year })
      } catch {
        // Sem rede: fica com o que sabia.
      }
    },

    show: async () => {
      if (get().loading) return
      set({ loading: true })
      await load()
      set({ loading: false })
    },

    hide: () => set({ story: null }),
    reset: () => {
      session++
      set(INITIAL)
    }
  }
})
