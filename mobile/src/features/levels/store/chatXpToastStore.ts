import { create } from 'zustand'
import type { WsEvent } from '../../../shared/api/ws'

export const CHAT_XP_WS = 'level:chat_xp'
export const CHAT_XP_TOAST_MS = 2500

export interface ChatXpPayload {
  xp: number
  base_xp?: number
  channel_id?: string
  conversation_id?: string
  daily_xp?: number
  daily_cap?: number
}

export interface ChatXpPulseEntry {
  id: number
  xp: number
}

export function chatXpRoomKey(payload: ChatXpPayload): string | null {
  if (payload.channel_id) return `channel:${payload.channel_id}`
  if (payload.conversation_id) return `conversation:${payload.conversation_id}`
  return null
}

interface ChatXpToastState {
  byRoom: Record<string, ChatXpPulseEntry>
  handleWsEvent: (event: WsEvent) => void
  clearRoom: (room: string) => void
  reset: () => void
}

let nextId = 1
const timers = new Map<string, ReturnType<typeof setTimeout>>()

function clearRoomTimer(room: string): void {
  const existing = timers.get(room)
  if (existing) {
    clearTimeout(existing)
    timers.delete(room)
  }
}

export const useChatXpToastStore = create<ChatXpToastState>((set) => ({
  byRoom: {},

  handleWsEvent: (event) => {
    if (event.type !== CHAT_XP_WS) return
    const payload = event.payload as ChatXpPayload | null
    if (!payload || !Number.isFinite(payload.xp) || payload.xp <= 0) return
    const room = chatXpRoomKey(payload)
    if (!room) return

    const id = nextId++
    clearRoomTimer(room)
    set((state) => ({
      byRoom: { ...state.byRoom, [room]: { id, xp: Math.round(payload.xp) } }
    }))
    timers.set(
      room,
      setTimeout(() => {
        timers.delete(room)
        set((state) => {
          if (state.byRoom[room]?.id !== id) return state
          const byRoom = { ...state.byRoom }
          delete byRoom[room]
          return { byRoom }
        })
      }, CHAT_XP_TOAST_MS)
    )
  },

  clearRoom: (room) => {
    clearRoomTimer(room)
    set((state) => {
      if (!(room in state.byRoom)) return state
      const byRoom = { ...state.byRoom }
      delete byRoom[room]
      return { byRoom }
    })
  },

  reset: () => {
    timers.forEach((t) => clearTimeout(t))
    timers.clear()
    set({ byRoom: {} })
  }
}))
