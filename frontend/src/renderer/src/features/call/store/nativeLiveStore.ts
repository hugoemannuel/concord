import { create } from 'zustand'
import type { NativeLiveAvailability } from '../../../../../shared/nativeLive'
import { loadNativeLivePref, saveNativeLivePref } from '../lib/nativeLiveChoice'
import type { ScreenProfile } from '../lib/screenProfile'

// Motor nativo da live (helper concord-live, docs/adr/0031 e 0135): se existe
// nesta máquina, o que a pessoa escolheu (null = automático), se anda falhando e se a
// minha live está saindo por ele. Lido pelo modal da live e por quem decide o
// caminho ao transmitir.

interface NativeLiveState {
  availability: NativeLiveAvailability | null
  pref: boolean | null
  /** Falhou várias vezes seguidas: por um tempo, as lives seguem pelo Chromium. */
  failed: boolean
  /** O que a minha live no ar pelo motor nativo oferece; null = não está saindo por ele. */
  live: ScreenProfile | null
  /** Pergunta ao main uma vez por sessão do app (de novo só se a placa não respondeu). */
  load: () => Promise<NativeLiveAvailability | null>
  setPref: (on: boolean) => void
  /** O motor falhou, ao começar ou no meio da live. */
  noteFault: () => void
  /** Uma live deu certo por ele: as falhas de antes não contam mais. */
  noteGood: () => void
}

/** Uma falha pode ser só daquela hora; tantas seguidas, não. */
const FAULTS_IN_A_ROW = 2
/** Quanto tempo ele fica de fora. Depois vale uma tentativa: outra falha, e sai de novo. */
const PAUSE_MS = 10 * 60_000
/** A placa não respondeu: perguntar de novo depois disto, com a pessoa já fazendo outra coisa. */
const ASK_AGAIN_MS = [60_000, 5 * 60_000, 15 * 60_000]

let faults = 0
let pause: ReturnType<typeof setTimeout> | undefined
let loading: Promise<NativeLiveAvailability | null> | null = null
let lateAnswers = 0

const ask = (): Promise<NativeLiveAvailability | null> =>
  (window.api?.nativeLive?.availability() ?? Promise.resolve(null)).catch(() => null)

export const useNativeLiveStore = create<NativeLiveState>((set) => {
  const forgive = (): void => {
    faults = 0
    clearTimeout(pause)
  }
  const keep = (availability: NativeLiveAvailability | null): NativeLiveAvailability | null => {
    set({ availability })
    if (availability?.late && lateAnswers < ASK_AGAIN_MS.length)
      setTimeout(() => void askAgain(), ASK_AGAIN_MS[lateAnswers++])
    return availability
  }
  // `load` só troca de resposta quando a nova chega: nenhuma live espera por ela.
  const askAgain = async (): Promise<void> => {
    loading = Promise.resolve(keep(await ask()))
  }
  return {
    availability: null,
    pref: loadNativeLivePref(),
    failed: false,
    live: null,
    load: () => (loading ??= ask().then(keep)),
    setPref: (on) => {
      saveNativeLivePref(on)
      forgive()
      // Religar de propósito vale uma tentativa nova.
      set({ pref: on, failed: false })
    },
    noteFault: () => {
      faults += 1
      if (faults < FAULTS_IN_A_ROW) return
      clearTimeout(pause)
      pause = setTimeout(() => set({ failed: false }), PAUSE_MS)
      set({ failed: true })
    },
    noteGood: forgive
  }
})
