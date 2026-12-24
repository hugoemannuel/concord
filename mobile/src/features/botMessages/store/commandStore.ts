// Cópia do desktop (frontend/src/renderer/src/features/botMessages/store/commandStore.ts): mantenha os dois iguais.
import { create } from 'zustand'
import { listRoomCommands } from '../api/interactions'
import type { CommandBot } from '../lib/types'

/** Um comando novo aparece no máximo um minuto depois, sem evento próprio. */
const FRESH_MS = 60_000

interface CommandState {
  /** Bots com comandos em cada sala já aberta com "/". */
  byRoom: Record<string, CommandBot[]>
  /** Busca os comandos da sala, se os guardados já passaram do prazo. */
  load: (room: string) => Promise<void>
  reset: () => void
}

/** Quando cada sala foi pedida; a que falhou sai daqui para tentar de novo. */
const askedAt = new Map<string, number>()

export const useCommandStore = create<CommandState>((set) => ({
  byRoom: {},

  load: async (room) => {
    const last = askedAt.get(room)
    if (last !== undefined && Date.now() - last < FRESH_MS) return
    askedAt.set(room, Date.now())
    try {
      const bots = await listRoomCommands(room)
      set((s) => ({ byRoom: { ...s.byRoom, [room]: bots } }))
    } catch {
      // Sem os comandos dos bots, o "/" continua com os do app.
      askedAt.delete(room)
    }
  },

  reset: () => {
    askedAt.clear()
    set({ byRoom: {} })
  }
}))
