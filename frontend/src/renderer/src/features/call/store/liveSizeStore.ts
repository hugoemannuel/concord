import { create } from 'zustand'
import { parseSize } from '../lib/liveSize'

// De que tamanho eu gosto de ver a live. Vale para todas e fica lembrado neste
// computador; null = nunca mexi (o tamanho de sempre). Cada tela encaixa a
// escolha no espaço que tem na hora, sem mudar o que está guardado.

export interface LiveSizes {
  /** Fração do palco da chamada que a live ocupa (lib/liveSize). */
  stage: number | null
  /** Largura da miniatura fora da chamada, em px (lib/miniPlayerSize). */
  mini: number | null
  /** Fração da altura que é da chamada, com a conversa da DM embaixo (lib/callSplit). */
  split: number | null
  /** Largura do chat ao lado da chamada no canal de voz, em px (chat/lib/voiceChatWidth). */
  chat: number | null
}

export type LiveSizeKey = keyof LiveSizes

const storageKey = (key: LiveSizeKey): string => `concord:live-size:${key}`

function load(key: LiveSizeKey): number | null {
  try {
    return parseSize(localStorage.getItem(storageKey(key)))
  } catch {
    return null
  }
}

function save(key: LiveSizeKey, size: number | null): void {
  try {
    if (size === null) localStorage.removeItem(storageKey(key))
    else localStorage.setItem(storageKey(key), String(size))
  } catch {
    // Sem armazenamento: vale só até fechar o app.
  }
}

interface LiveSizeState extends LiveSizes {
  setSize: (key: LiveSizeKey, size: number) => void
  /** Duplo clique na alça: volta ao tamanho de sempre. */
  resetSize: (key: LiveSizeKey) => void
}

export const useLiveSizeStore = create<LiveSizeState>()((set) => ({
  stage: load('stage'),
  mini: load('mini'),
  split: load('split'),
  chat: load('chat'),
  setSize: (key, size) => {
    save(key, size)
    set({ [key]: size })
  },
  resetSize: (key) => {
    save(key, null)
    set({ [key]: null })
  }
}))
