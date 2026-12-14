import { create } from 'zustand'

/**
 * Estado da janela histórica por sala (fora do god store chatStore).
 *
 * Quando a pessoa pula para uma mensagem muito antiga via `around`, a lista da
 * sala mostra apenas a janela ao redor dela (`detachedByRoom[room] = true`).
 * Enquanto estiver desconectada do presente, mensagens ao vivo recebidas pelo
 * WS não entram no fim da janela (para não criar buracos), mas contam em
 * `missedByRoom[room]` para o selo do botão "Voltar às mensagens recentes".
 *
 * `epochByRoom` muda a cada navegação (pular, voltar ao presente, abrir/fechar
 * sala) para descartar respostas HTTP antigas que chegam fora de ordem.
 */
export interface ChatWindowState {
  detachedByRoom: Record<string, boolean>
  missedByRoom: Record<string, number>
  epochByRoom: Record<string, number>
  isDetached: (room: string) => boolean
  epochOf: (room: string) => number
  bumpEpoch: (room: string) => number
  setDetached: (room: string, detached: boolean) => void
  noteLiveMessage: (room: string) => void
  clearRoom: (room: string) => void
  reset: () => void
}

const omitKey = <T>(record: Record<string, T>, key: string): Record<string, T> => {
  if (!(key in record)) return record
  const next = { ...record }
  delete next[key]
  return next
}

export const useChatWindowStore = create<ChatWindowState>()((set, get) => ({
  detachedByRoom: {},
  missedByRoom: {},
  epochByRoom: {},

  isDetached: (room) => Boolean(get().detachedByRoom[room]),

  epochOf: (room) => get().epochByRoom[room] ?? 0,

  bumpEpoch: (room) => {
    const nextEpoch = (get().epochByRoom[room] ?? 0) + 1
    set((state) => ({
      epochByRoom: { ...state.epochByRoom, [room]: nextEpoch }
    }))
    return nextEpoch
  },

  setDetached: (room, detached) =>
    set((state) => ({
      detachedByRoom: detached
        ? { ...state.detachedByRoom, [room]: true }
        : omitKey(state.detachedByRoom, room),
      missedByRoom: detached ? state.missedByRoom : omitKey(state.missedByRoom, room)
    })),

  noteLiveMessage: (room) =>
    set((state) => {
      if (!state.detachedByRoom[room]) return {}
      return {
        missedByRoom: { ...state.missedByRoom, [room]: (state.missedByRoom[room] ?? 0) + 1 }
      }
    }),

  clearRoom: (room) =>
    set((state) => ({
      detachedByRoom: omitKey(state.detachedByRoom, room),
      missedByRoom: omitKey(state.missedByRoom, room),
      epochByRoom: { ...state.epochByRoom, [room]: (state.epochByRoom[room] ?? 0) + 1 }
    })),

  reset: () => set({ detachedByRoom: {}, missedByRoom: {}, epochByRoom: {} })
}))
