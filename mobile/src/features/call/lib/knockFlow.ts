import { ApiError } from '../../../shared/api/client'
import { listServerCalls } from '../api/calls'
import { useCallNoticeStore } from '../store/callNoticeStore'
import { useCallSessionStore } from '../store/callSessionStore'
import { useKnockStore, type KnockTarget } from '../store/knockStore'
import type { CallUser } from './callTypes'
import { declinedText, KNOCK_COPY } from './knockCopy'

// Pedir para entrar numa sala trancada (o "bater na porta" do desktop), pelos eventos WS do backend:
// call:knock / call:knock_cancel / call:knock_respond (eu mando); call:knock, call:knock_resolved (sala) e
// call:knock_accepted / call:knock_declined (só para mim) chegam.

export interface KnockDeps {
  send: (type: string, payload: unknown) => void
  findCallId: (target: KnockTarget) => Promise<string | null>
  /** Entra no canal pelo fluxo normal (o servidor já me deu o passe). */
  join: (target: KnockTarget) => Promise<void>
  /** Toca a batida (quem está na call; calada no mudo/ensurdecido). */
  knockSound: () => void
}

/** A call ativa do canal, pela lista do servidor. */
export async function findChannelCallId(target: KnockTarget): Promise<string | null> {
  const calls = await listServerCalls(target.serverId)
  return calls.find((c) => c.call?.channel_id === target.channelId && c.call.status !== 'ended')?.call?.id ?? null
}

/** A entrada falhou por sala trancada (423)? */
export const isLockedError = (err: unknown): boolean => err instanceof ApiError && err.status === 423

let deps: KnockDeps | null = null
/** Liga o fluxo às dependências reais (callRuntime) ou às do teste. */
export function setKnockDeps(next: KnockDeps | null): void {
  deps = next
}

const notice = (text: string): void => useCallNoticeStore.getState().show(text)

/** "Pedir para entrar": acha a call do canal e bate na porta. */
export async function askToJoin(): Promise<void> {
  const mine = useKnockStore.getState().mine
  if (!mine || !deps) return
  try {
    const callId = await deps.findCallId(mine.target)
    if (!callId) {
      useKnockStore.getState().clearMine()
      return notice(KNOCK_COPY.callGone)
    }
    deps.send('call:knock', { call_id: callId })
    useKnockStore.getState().waiting(callId)
  } catch {
    notice(KNOCK_COPY.askFailed)
  }
}

export function cancelAsk(): void {
  const mine = useKnockStore.getState().mine
  if (mine?.target.callId) deps?.send('call:knock_cancel', { call_id: mine.target.callId })
  useKnockStore.getState().clearMine()
}

/** Quem está dentro responde a um pedido (o primeiro a responder vence, no servidor). */
export function respondToKnock(userId: string, accept: boolean): void {
  const callId = useCallSessionStore.getState().callId
  if (callId) deps?.send('call:knock_respond', { call_id: callId, user_id: userId, accept })
  useKnockStore.getState().removeRequest(userId)
}

/** O servidor recusou o pedido (ex.: a sala encheu): não fica esperando resposta. */
function onError(p: { call_id?: string; message?: string }): void {
  if (!myPending(p.call_id)) return
  useKnockStore.getState().clearMine()
  notice(p.message ?? KNOCK_COPY.askFailed)
}

type Payload = { call_id?: string; user?: CallUser; user_id?: string; reason?: string }

const myPending = (callId: string | undefined): boolean => {
  const mine = useKnockStore.getState().mine
  return Boolean(mine && mine.status === 'waiting' && mine.target.callId === callId)
}

function onAccepted(p: Payload): void {
  const mine = useKnockStore.getState().mine
  if (!mine || !myPending(p.call_id)) return
  useKnockStore.getState().clearMine()
  void deps?.join(mine.target)
}

function onDeclined(p: Payload): void {
  if (!myPending(p.call_id)) return
  useKnockStore.getState().clearMine()
  notice(declinedText(p.reason ?? ''))
}

function onKnock(p: Payload): void {
  if (!p.user || p.call_id !== useCallSessionStore.getState().callId) return
  const fresh = !useKnockStore.getState().requests.some((r) => r.id === p.user?.id)
  useKnockStore.getState().addRequest(p.user)
  if (fresh) deps?.knockSound()
}

function onResolved(p: Payload): void {
  if (p.user_id && p.call_id === useCallSessionStore.getState().callId) useKnockStore.getState().removeRequest(p.user_id)
}

/** Os eventos da sala trancada, para o mapa de `callEvents`. */
export const KNOCK_HANDLERS: Record<string, (payload: never) => void> = {
  'call:knock_accepted': onAccepted as (p: never) => void,
  'call:knock_declined': onDeclined as (p: never) => void,
  'call:knock_error': onError as (p: never) => void,
  'call:knock': onKnock as (p: never) => void,
  'call:knock_resolved': onResolved as (p: never) => void
}
