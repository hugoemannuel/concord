import { create } from 'zustand'
import type { ActiveRoom } from '../lib/unreadCounts'

interface ActiveRoomState {
  /** Chat aberto na tela agora; mensagem dele não conta como não lida. */
  active: ActiveRoom | null
  /** Os chats empilhados, do primeiro aberto ao que está na frente (o tópico abre por cima do canal). */
  stack: ActiveRoom[]
  enter: (room: ActiveRoom) => void
  /** Fechou: volta a valer o que estava por baixo. */
  leave: (room: ActiveRoom) => void
  reset: () => void
}

const same = (a: ActiveRoom, b: ActiveRoom): boolean => a.kind === b.kind && a.id === b.id

const topOf = (stack: ActiveRoom[]): Pick<ActiveRoomState, 'active' | 'stack'> => ({ stack, active: stack.at(-1) ?? null })

export const useActiveRoomStore = create<ActiveRoomState>()((set) => ({
  active: null,
  stack: [],
  enter: (room) => set((s) => topOf([...s.stack, room])),
  leave: (room) =>
    set((s) => {
      const at = s.stack.findLastIndex((r) => same(r, room))
      return topOf(s.stack.filter((_, i) => i !== at))
    }),
  reset: () => set(topOf([]))
}))
