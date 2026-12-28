import { create } from 'zustand'
import { usePushToTalkStore } from './pushToTalkStore'

interface TalkButtonState {
  /** O microfone está aberto pelo botão (segurando, ou no atraso depois de soltar). */
  open: boolean
  press: () => void
  /** Soltou: fecha depois do "Atraso ao soltar", para não cortar o fim da frase. */
  release: () => void
  /** Fecha já (o botão saiu da tela). */
  close: () => void
}

let closing: ReturnType<typeof setTimeout> | undefined

/** O botão "Segure para falar" da chamada. */
export const useTalkButtonStore = create<TalkButtonState>()((set, get) => ({
  open: false,
  press: () => {
    clearTimeout(closing)
    set({ open: true })
  },
  release: () => {
    clearTimeout(closing)
    closing = setTimeout(get().close, usePushToTalkStore.getState().releaseMs)
  },
  close: () => {
    clearTimeout(closing)
    set({ open: false })
  }
}))
