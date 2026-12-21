// Painel "Voz conectada" (embaixo da sidebar, acima do usuário): textos e para
// onde o clique no nome do canal leva. Puro, sem React.
import type { CallKind, CallStatus } from '../store/callStore'
import { callRoute } from './callUtils'

/** "canal / servidor" na chamada de canal; o nome da pessoa na DM ou o do grupo. */
export function voicePanelLabel(call: {
  type: CallKind | null
  channelName: string | null | undefined
  serverName: string | null | undefined
  peerName: string | null | undefined
  groupName?: string | null
}): string {
  if (call.type === 'channel') {
    const channel = call.channelName?.trim() || 'Canal de voz'
    const server = call.serverName?.trim()
    return server ? `${channel} / ${server}` : channel
  }
  const name = call.type === 'group' ? call.groupName : call.peerName
  return name?.trim() || 'Chamada'
}

/**
 * Para onde o clique no nome leva, de qualquer tela: o canal de voz no
 * servidor da chamada (não o que está aberto), a DM com a pessoa ou o grupo.
 */
export function voicePanelRoute(call: {
  type: CallKind | null
  serverId: string | null
  channelId: string | null
  participants: { id: string }[]
  conversationId?: string | null
}): string | null {
  return callRoute({
    type: call.type,
    serverId: call.serverId,
    channelId: call.channelId,
    peerId: call.participants[0]?.id ?? null,
    conversationId: call.conversationId
  })
}

/** Só na chamada (ou chamando alguém); a chamada recebida é do modal. */
export function showVoicePanel(status: CallStatus): boolean {
  return status === 'active' || status === 'outgoing'
}

/** `connection`: título da conexão de voz (callConnectionView), na chamada ativa. */
export function voicePanelHeading(status: CallStatus, connection: string): string {
  return status === 'outgoing' ? 'Chamando…' : connection
}

/** Linha embaixo do nome na barra do usuário. */
export function userBarSubtitle(user: {
  inCall: boolean
  note: string | null | undefined
  statusLabel: string
  /** Jogo em andamento (Em atividade): vale mais que "Em call". */
  game?: string | null
}): string {
  if (user.game) return user.game
  if (user.inCall) return 'Em call'
  return user.note?.trim() || user.statusLabel
}

/**
 * Anel verde na foto da barra do usuário: só na chamada, falando (detecção
 * local em speakingIds) e nunca mudo.
 */
export function userBarSpeaking(me: {
  inCall: boolean
  muted: boolean
  userId: string | null | undefined
  speakingIds: readonly string[]
}): boolean {
  if (!me.inCall || me.muted || !me.userId) return false
  return me.speakingIds.includes(me.userId)
}
