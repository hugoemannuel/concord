import { create } from 'zustand'
import { readSavedJson, writeSavedJson } from '../../../shared/lib/savedJson'

type Counts = Record<string, number>

/** O que uma mensagem soma: a bolinha de não lida, o número de menção ou os dois. */
export interface UnreadHit {
  unread: boolean
  mention: boolean
}

interface UnreadCounts {
  byChannel: Counts
  byServer: Counts
  /** Menções a mim (o selo com número): canal silenciado não acende a bolinha, mas a menção continua aparecendo. */
  mentionsByChannel: Counts
  mentionsByServer: Counts
  /** De que servidor é cada canal com algo novo: a lista de canais dele pode nem ter carregado. */
  serverOf: Record<string, string>
}

interface UnreadState extends UnreadCounts {
  /** Mensagem nova num canal fechado. Sem servidor conhecido, conta só no canal. */
  add: (channelId: string, serverId: string | null | undefined, hit?: UnreadHit) => void
  /** Abriu o canal: zera e desconta do servidor. */
  clearChannel: (channelId: string, serverId: string | null | undefined) => void
  /** "Marcar como lido" no servidor; também quando a pessoa o perde (saiu, foi tirada). */
  forgetServer: (serverId: string) => void
  /** Guarda neste aparelho: o Android fecha o app em segundo plano, e a bolinha não pode sumir por isso. */
  save: () => void
  reset: () => void
}

const KEY = 'salinha.unread'
const PLAIN: UnreadHit = { unread: true, mention: false }
const EMPTY: UnreadCounts = { byChannel: {}, byServer: {}, mentionsByChannel: {}, mentionsByServer: {}, serverOf: {} }

const plus = (counts: Counts, key: string | null | undefined, n: number): Counts => {
  if (!key || n === 0) return counts
  const total = Math.max((counts[key] ?? 0) + n, 0)
  if (total > 0) return { ...counts, [key]: total }
  const { [key]: _zero, ...rest } = counts
  return rest
}

const without = <T>(map: Record<string, T>, gone: (key: string) => boolean): Record<string, T> =>
  Object.fromEntries(Object.entries(map).filter(([key]) => !gone(key)))

function savedCounts(): UnreadCounts {
  const saved = readSavedJson(KEY) as Partial<UnreadCounts> | null
  return { ...EMPTY, ...(saved && typeof saved.byChannel === 'object' ? saved : {}) }
}

// Só neste aparelho: o servidor não guarda não lida de canal (só de DM), como no desktop.
export const useUnreadStore = create<UnreadState>()((set, get) => ({
  ...savedCounts(),
  add: (channelId, serverId, { unread, mention } = PLAIN) => {
    if (!unread && !mention) return
    set((s) => ({
      byChannel: plus(s.byChannel, channelId, Number(unread)),
      byServer: plus(s.byServer, serverId, Number(unread)),
      mentionsByChannel: plus(s.mentionsByChannel, channelId, Number(mention)),
      mentionsByServer: plus(s.mentionsByServer, serverId, Number(mention)),
      serverOf: serverId ? { ...s.serverOf, [channelId]: serverId } : s.serverOf
    }))
  },
  clearChannel: (channelId, serverId) => {
    const s = get()
    const unread = s.byChannel[channelId] ?? 0
    const mentions = s.mentionsByChannel[channelId] ?? 0
    if (unread + mentions === 0) return
    const server = serverId ?? s.serverOf[channelId]
    set({
      byChannel: plus(s.byChannel, channelId, -unread),
      byServer: plus(s.byServer, server, -unread),
      mentionsByChannel: plus(s.mentionsByChannel, channelId, -mentions),
      mentionsByServer: plus(s.mentionsByServer, server, -mentions),
      serverOf: without(s.serverOf, (id) => id === channelId)
    })
  },
  forgetServer: (serverId) =>
    set((s) => {
      const itsChannel = (id: string): boolean => s.serverOf[id] === serverId
      const itself = (id: string): boolean => id === serverId
      return {
        byChannel: without(s.byChannel, itsChannel),
        mentionsByChannel: without(s.mentionsByChannel, itsChannel),
        byServer: without(s.byServer, itself),
        mentionsByServer: without(s.mentionsByServer, itself),
        serverOf: without(s.serverOf, itsChannel)
      }
    }),
  save: () => {
    const { byChannel, byServer, mentionsByChannel, mentionsByServer, serverOf } = get()
    writeSavedJson(KEY, { byChannel, byServer, mentionsByChannel, mentionsByServer, serverOf })
  },
  reset: () => {
    set(EMPTY)
    writeSavedJson(KEY, null)
  }
}))
