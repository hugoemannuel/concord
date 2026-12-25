import { create } from 'zustand'
import type { NativeLiveAvailability } from '../../../../../shared/nativeLive'
import { loadNativeLivePref, saveNativeLivePref } from '../lib/nativeLiveChoice'
import type { ScreenProfile } from '../lib/screenProfile'

// Motor nativo da live (helper concord-live, docs/adr/0031 e 0135): se existe
// nesta máquina, o que a pessoa escolheu (null = automático), se já falhou e se a
// minha live está saindo por ele. Lido pelo modal da live e por quem decide o
// caminho ao transmitir.

interface NativeLiveState {
  availability: NativeLiveAvailability | null
  pref: boolean | null
  /** Falhou nesta sessão do app: as próximas lives seguem pelo Chromium. */
  failed: boolean
  /** O que a minha live no ar pelo motor nativo oferece; null = não está saindo por ele. */
  live: ScreenProfile | null
  /** Pergunta ao main uma vez por sessão do app. */
  load: () => Promise<NativeLiveAvailability | null>
  setPref: (on: boolean) => void
}

let loading: Promise<NativeLiveAvailability | null> | null = null

export const useNativeLiveStore = create<NativeLiveState>((set) => ({
  availability: null,
  pref: loadNativeLivePref(),
  failed: false,
  live: null,
  load: () => {
    loading ??= (window.api?.nativeLive?.availability() ?? Promise.resolve(null))
      .catch(() => null)
      .then((availability) => {
        set({ availability })
        return availability
      })
    return loading
  },
  setPref: (on) => {
    saveNativeLivePref(on)
    // Religar de propósito vale uma tentativa nova.
    set({ pref: on, failed: false })
  }
}))
