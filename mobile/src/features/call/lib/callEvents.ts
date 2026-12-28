import type { WsEvent } from '../../../shared/api/ws'
import { friendName } from '../../personalNotes/lib/friendNames'
import { friendNicknames } from '../../personalNotes/store/friendNicknameStore'
import { useCallNoticeStore } from '../store/callNoticeStore'
import { useAnnouncedLivesStore } from '../store/announcedLivesStore'
import { useCallSessionStore } from '../store/callSessionStore'
import { useIncomingCallStore } from '../store/incomingCallStore'
import { useInviteValidityStore } from '../store/inviteValidityStore'
import { useParticipantsStore } from '../store/participantsStore'
import { useRecentArrivalsStore } from '../store/recentArrivalsStore'
import { playPersonSound } from './personSounds'
import { KNOCK_HANDLERS } from './knockFlow'
import { isRoomCall, type InvitePayload, type MovedPayload, type UserPayload, type VoicePayload } from './callTypes'
import { DRAW_HANDLERS } from './drawingEvents'
import { ringGroupInvite } from './groupInvite'
import { LIVE_HANDLERS } from './liveEvents'
import { LOCK_HANDLERS } from './roomLock'

type Handler = (payload: never, meId: string | null) => void

const session = () => useCallSessionStore.getState()
const people = () => useParticipantsStore.getState()
const notice = (message: string): void => useCallNoticeStore.getState().show(message)
const isMine = (callId: string): boolean => session().callId === callId

/** Volta a ocioso: a mídia, a sala de eventos e os outros estados são desligados pelo callTeardown, que ouve a sessão. */
const endCall = (): void => session().reset()

/** Toca mesmo comigo em outra call (estilo Discord): atender troca de call. */
function onInvite(p: InvitePayload): void {
  if (p.type === 'group') return ringGroupInvite(p)
  if (p.type !== 'dm') return
  useIncomingCallStore.getState().ring({ callId: p.call_id, conversationId: p.conversation_id ?? null, initiator: p.initiator })
}

function onRing(p: { call_id: string; callee: UserPayload['user'] }): void {
  if (isMine(p.call_id)) people().upsert(p.callee)
}

function onAccept(p: UserPayload): void {
  if (!isMine(p.call_id)) return
  people().upsert(p.user)
  if (session().phase === 'outgoing') session().setPhase('connecting')
}

function onDecline(p: UserPayload): void {
  if (!isMine(p.call_id)) return
  notice(`${friendName(p.user, friendNicknames())} recusou a chamada.`)
  endCall()
}

function onJoined(p: UserPayload, meId: string | null): void {
  if (!isMine(p.call_id) || p.user.id === meId) return
  if (!isRoomCall(session().kind)) return
  people().upsert(p.user)
  const { channelId } = session()
  if (channelId) useRecentArrivalsStore.getState().join(channelId, p.user.id, meId ?? undefined)
  playPersonSound('entrance', p.user)
}

function onLeft(p: UserPayload, meId: string | null): void {
  if (!isMine(p.call_id) || p.user.id === meId) return
  if (isRoomCall(session().kind)) {
    people().remove(p.user.id)
    useAnnouncedLivesStore.getState().removePerson(p.user.id)
    const { channelId } = session()
    if (channelId) useRecentArrivalsStore.getState().leave(channelId, p.user.id)
    playPersonSound('exit', p.user)
    return
  }
  notice(`${friendName(p.user, friendNicknames())} saiu da chamada.`)
  endCall()
}

function onVoice(p: VoicePayload): void {
  if (!isMine(p.call_id)) return
  people().setVoice(p.user_id, {
    muted: p.muted,
    deafened: p.deafened,
    serverMuted: Boolean(p.server_muted),
    serverDeafened: Boolean(p.server_deafened)
  })
}

function onEnded(p: { call_id: string }): void {
  const incoming = useIncomingCallStore.getState()
  if (incoming.call?.callId === p.call_id) incoming.clear()
  if (!isMine(p.call_id)) return
  notice('A chamada terminou.')
  endCall()
}

function onBusy(p: { call_id?: string }): void {
  // Resposta atrasada de uma ligação que já desfiz: não encerra a chamada de agora.
  if (p.call_id && session().callId && !isMine(p.call_id)) return
  notice('Essa pessoa já está em outra chamada.')
  endCall()
}

function onError(p: { message?: string }): void {
  if (p.message) notice(p.message)
}

function onMoved(p: MovedPayload, meId: string | null): void {
  if (p.user.id !== meId || !isMine(p.from_call_id)) return
  session().setMovedTo({ channelId: p.channel_id, name: p.channel_name })
}

/** Call acabada (todos os cartões de convite viram inválidos) ou convite usado (só os de convidado). */
function onInviteEnded(p: { call_id?: string; role?: string }): void {
  if (p.call_id) useInviteValidityStore.getState().markInvalid(p.call_id, p.role === 'invitee' ? 'invitee' : undefined)
}

const HANDLERS: Record<string, Handler> = {
  'call:invite': onInvite as Handler,
  'call:ring': onRing as Handler,
  'call:accept': onAccept as Handler,
  'call:decline': onDecline as Handler,
  'call:joined': onJoined as Handler,
  'call:left': onLeft as Handler,
  'call:voice': onVoice as Handler,
  'call:ended': onEnded as Handler,
  'call:busy': onBusy as Handler,
  'call:error': onError as Handler,
  'call:moved': onMoved as Handler,
  ...(KNOCK_HANDLERS as Record<string, Handler>),
  ...(LIVE_HANDLERS as Record<string, Handler>),
  ...(DRAW_HANDLERS as Record<string, Handler>),
  ...(LOCK_HANDLERS as Record<string, Handler>),
  'call:invite_ended': onInviteEnded as Handler
}

/** O servidor me tirou da chamada em que ainda estou (quem sai de propósito já esqueceu dela). */
export function isMyLeft({ type, payload }: WsEvent, meId: string | null): boolean {
  if (type !== 'call:left') return false
  const p = payload as UserPayload
  return isMine(p.call_id) && p.user.id === meId
}

/** Aplica um evento WS `call:*` às stores. Eventos de outra chamada ou desconhecidos são ignorados. */
export function handleCallEvent(event: WsEvent, meId: string | null): void {
  HANDLERS[event.type]?.(event.payload as never, meId)
}
