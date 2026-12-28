import { onWsEvent, type WsEvent } from '../../../shared/api/ws'
import { useNetworkStore } from '../../../shared/store/networkStore'
import { useAuthStore } from '../../auth/store/authStore'
import type { ExtraMessageData, Message } from '../api/messages'
import { isRetryReason, removePending, retryText, settlePending, updatePending, type PendingMessage } from '../lib/pendingMessages'
import { sendNotice, type SendOutcome } from '../lib/sendOutcome'
import { createRoomStore } from './roomStore'

/** Nenhuma pendente (o mesmo objeto, para a sala sair do mapa). */
const NONE: PendingMessage[] = []

/** Minhas mensagens que o servidor ainda não confirmou, por sala. */
export const pendingMessages = createRoomStore<PendingMessage[]>(NONE)

export type RoomSender = (text: string, extra?: ExtraMessageData) => Promise<SendOutcome>

const change = (room: string, next: (list: PendingMessage[]) => PendingMessage[]): void =>
  pendingMessages.update(room, (list) => {
    const changed = next(list)
    return changed.length === 0 ? NONE : changed
  })

// --- O aviso do servidor de que a mensagem entrou ---

/** Quanto esperar o aviso de uma mensagem que a resposta do envio já confirmou. */
const ECHO_WAIT_MS = 10_000

let awaited: { key: string; until: number }[] = []
let listening = false

const echoKey = (room: string, content: string): string => `${room} ${content.trim()}`

/** O aviso desta mensagem já era esperado (a resposta chegou antes)? Então não leva outra pendente de mesmo texto. */
function takeAwaited(key: string): boolean {
  const now = Date.now()
  awaited = awaited.filter((e) => e.until > now)
  const index = awaited.findIndex((e) => e.key === key)
  if (index === -1) return false
  awaited.splice(index, 1)
  return true
}

function onEcho(event: WsEvent): void {
  if (event.type !== 'message:create') return
  const message = (event.payload as { message?: Message } | null)?.message
  if (!message || message.author_id !== useAuthStore.getState().user?.id) return
  const room = message.channel_id ? `channel:${message.channel_id}` : `conversation:${message.conversation_id}`
  if (!takeAwaited(echoKey(room, message.content))) change(room, (list) => settlePending(list, message.content))
}

function listen(): void {
  if (listening) return
  listening = true
  onWsEvent(onEcho)
}

// --- Da pessoa mandar até o servidor confirmar ---

let nextLocalId = 1

/** A mensagem aparece como "Enviando…"; devolve o id dela na lista. */
export function addPending(room: string, message: Pick<PendingMessage, 'content' | 'replyToId' | 'mentionRoleIds'>): string {
  listen()
  const localId = `p${nextLocalId++}`
  change(room, (list) => [...list, { ...message, localId, status: 'sending', error: null }])
  return localId
}

/** O servidor respondeu que gravou. */
export function confirmPending(room: string, localId: string): void {
  const item = pendingMessages.get(room).find((p) => p.localId === localId)
  if (!item) return
  awaited.push({ key: echoKey(room, item.content), until: Date.now() + ECHO_WAIT_MS })
  discardPending(room, localId)
}

export const discardPending = (room: string, localId: string): void => change(room, (list) => removePending(list, localId))

export const failPending = (room: string, localId: string, error: string): void => change(room, (list) => updatePending(list, localId, { status: 'failed', error }))

/** Por que tentar de novo não deu certo. */
function retryFailure(outcome: SendOutcome): string {
  if (isRetryReason(outcome)) return retryText(outcome, useNetworkStore.getState().online)
  if (outcome === 'forbidden') return 'Você não pode mais enviar mensagens aqui.'
  if (typeof outcome === 'object') return sendNotice(outcome) as string
  return 'O servidor recusou a mensagem.'
}

/** O chat aberto em cada sala: é por ele que "Tentar de novo" manda (a mensagem já entra na lista). */
const senders = new Map<string, RoomSender>()

export function registerSender(room: string, send: RoomSender): () => void {
  senders.set(room, send)
  return () => {
    if (senders.get(room) === send) senders.delete(room)
  }
}

export async function retryPending(room: string, localId: string): Promise<void> {
  const send = senders.get(room)
  const item = pendingMessages.get(room).find((p) => p.localId === localId)
  if (!send || !item || item.status === 'sending') return
  change(room, (list) => updatePending(list, localId, { status: 'sending', error: null }))
  const outcome = await send(item.content, pendingExtra(item))
  if (outcome === 'ok') confirmPending(room, localId)
  else failPending(room, localId, retryFailure(outcome))
}

/** Resposta e cargos da pendente, só o que existe. */
export function pendingExtra({ replyToId, mentionRoleIds }: Pick<PendingMessage, 'replyToId' | 'mentionRoleIds'>): ExtraMessageData | undefined {
  if (!replyToId && mentionRoleIds.length === 0) return undefined
  return { ...(replyToId ? { replyToId } : {}), ...(mentionRoleIds.length ? { mentionRoleIds } : {}) }
}
