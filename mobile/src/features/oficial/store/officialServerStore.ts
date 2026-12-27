// Cópia do desktop (frontend/src/renderer/src/features/oficial/store/officialServerStore.ts): mantenha os dois iguais.
import { create } from 'zustand'
import {
  answerOfficialIntro,
  getOfficialServer,
  joinOfficialServer,
  type OfficialServer
} from '../api/officialServer'

interface OfficialServerState {
  server: OfficialServer | null
  /** Já perguntei ao servidor nesta sessão (mesmo que ele não tenha respondido). */
  checked: boolean
  /** A janela da primeira abertura está na tela: os anúncios do app esperam. */
  introOpen: boolean
  load: () => Promise<void>
  join: () => Promise<OfficialServer | null>
  answer: (stay: boolean) => Promise<void>
  setIntroOpen: (open: boolean) => void
  reset: () => void
}

const EMPTY = { server: null, checked: false, introOpen: false }

/** Só a última pergunta vale: uma leitura atrasada não desfaz a escolha nem passa para outra conta. */
let asked = 0

export const useOfficialServerStore = create<OfficialServerState>()((set) => {
  const choose = async (request: Promise<OfficialServer | null>): Promise<OfficialServer | null> => {
    const mine = ++asked
    const server = await request
    if (mine === asked) set({ server, checked: true })
    return server
  }
  return {
    ...EMPTY,
    load: async () => {
      const mine = ++asked
      try {
        const server = await getOfficialServer()
        if (mine === asked) set({ server })
      } catch (err) {
        // Sem resposta, o servidor abre como qualquer outro.
        console.error('[officialServerStore] load error:', err)
      }
      if (mine === asked) set({ checked: true })
    },
    join: () => choose(joinOfficialServer()),
    answer: async (stay) => {
      await choose(answerOfficialIntro(stay))
    },
    setIntroOpen: (introOpen) => set({ introOpen }),
    reset: () => {
      asked++
      set(EMPTY)
    }
  }
})
