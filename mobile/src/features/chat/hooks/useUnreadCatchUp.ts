import { useEffect, useMemo } from 'react'
import { AppState } from 'react-native'
import { onRealtimeOpen, realtime } from '../../../shared/api/realtime'
import { useAuthStore } from '../../auth/store/authStore'
import { notifySettingsReady } from '../../notifications/hooks/useNotifySettingsLive'
import { channelDecision } from '../../notifications/lib/channelDecision'
import { mentionKindOf } from '../../notifications/lib/notificationMute'
import { searchMessages, type SearchResult } from '../../search/api/search'
import { isSuspended } from '../../servers/lib/suspension'
import { roleIdsOf, useMyRolesStore } from '../../servers/store/myRolesStore'
import { useSelectedServerStore } from '../../servers/store/selectedServerStore'
import { useServersStore } from '../../servers/store/serversStore'
import { useTopicsStore } from '../../topics/store/topicsStore'
import type { Message } from '../api/messages'
import { createUnreadCatchUp, type UnreadCatchUp } from '../lib/unreadCatchUp'
import { useActiveRoomStore } from '../store/activeRoomStore'
import { useSeenUntilStore } from '../store/seenUntilStore'
import { useUnreadStore, type UnreadHit } from '../store/unreadStore'

/** O app fecha sem avisar em segundo plano; fora isso, guarda de tempos em tempos. */
const SAVE_EVERY_MS = 30_000
const NOTHING: UnreadHit = { unread: false, mention: false }

/** O que a mensagem de canal acende (silenciado, só menções...), pela mesma regra dos avisos. */
export function unreadHit(message: Message, serverId: string | undefined): UnreadHit {
  const me = useAuthStore.getState().user
  if (!me) return { unread: true, mention: false }
  return channelDecision(message, serverId, me, roleIdsOf(useMyRolesStore.getState(), me.id, serverId))
}

/** A busca traz os tópicos de todo mundo; ao vivo só chegam os que eu sigo ou em que me marcaram. */
function missedHit(message: SearchResult, serverId: string): UnreadHit {
  const me = useAuthStore.getState().user
  const topic = message.topic_parent_id && message.channel_id ? message.channel_id : null
  const mine = !topic || !me || useTopicsStore.getState().byId[topic]?.joined || mentionKindOf(message, me).direct
  return mine ? unreadHit(message, serverId) : NOTHING
}

/** Os meus servidores, o aberto na frente: é a bolinha que a pessoa está vendo. O suspenso não responde; reativado, volta para a conta. */
function serverIds(): string[] {
  const open = useSelectedServerStore.getState().serverId
  const ids = useServersStore.getState().servers.filter((s) => !isSuspended(s)).map((s) => s.id)
  return ids.sort((a, b) => Number(b === open) - Number(a === open))
}

const openChannel = (): string | null => {
  const { active } = useActiveRoomStore.getState()
  return active?.kind === 'channel' ? active.id : null
}

/** Guarda as não lidas e de onde contar juntos: um sem o outro acenderia o que já foi lido. */
function saveUnread(): void {
  useUnreadStore.getState().save()
  useSeenUntilStore.getState().save()
}

/** Confere, a cada conexão aberta, o que chegou nos canais com o app fechado, e guarda as não lidas neste aparelho. */
export function useUnreadCatchUp(signedIn: boolean): UnreadCatchUp {
  const catchUp = useMemo(
    () =>
      createUnreadCatchUp({
        servers: serverIds,
        // Sem as preferências, o servidor silenciado acenderia.
        myId: () => (notifySettingsReady() ? (useAuthStore.getState().user?.id ?? null) : null),
        openChannel,
        search: (id, params) => searchMessages({ kind: 'server', id }, params),
        decide: missedHit,
        add: (channelId, serverId, hit) => useUnreadStore.getState().add(channelId, serverId, hit),
        seenUntil: (serverId) => useSeenUntilStore.getState().byServer[serverId],
        advance: (serverId, at) => useSeenUntilStore.getState().advance(serverId, at)
      }),
    []
  )

  useEffect(() => {
    if (!signedIn) return
    const offOpen = onRealtimeOpen(catchUp.start)
    if (realtime.isConnected()) catchUp.start()
    const offServers = useServersStore.subscribe((now, before) => {
      if (now.servers !== before.servers) catchUp.serversChanged()
    })
    const offRooms = useActiveRoomStore.subscribe(({ active }) => {
      if (active?.kind === 'channel') catchUp.noteOpened(active.id)
    })
    const app = AppState.addEventListener('change', (state) => {
      if (state !== 'active') saveUnread()
    })
    const timer = setInterval(saveUnread, SAVE_EVERY_MS)
    return () => {
      offOpen()
      offServers()
      offRooms()
      app.remove()
      clearInterval(timer)
      catchUp.stop()
    }
  }, [signedIn, catchUp])

  return catchUp
}
