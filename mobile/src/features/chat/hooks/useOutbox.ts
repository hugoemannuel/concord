import { useCallback, useEffect, useRef } from 'react'
import { useNetworkStore } from '../../../shared/store/networkStore'
import type { ExtraMessageData, Message } from '../api/messages'
import { isRetryReason, retryText } from '../lib/pendingMessages'
import type { SendOutcome } from '../lib/sendOutcome'
import { isNonMessageCommand, locksAfterSend, type SlowmodeRule } from '../lib/slowmode'
import { replyDrafts } from '../store/drafts'
import { addPending, confirmPending, discardPending, failPending, registerSender, type RoomSender } from '../store/pendingStore'
import { blockRoom } from '../store/slowmodeStore'

/** Só texto aparece na hora no chat (anexo, GIF e figurinha esperam o servidor; comando não vira mensagem). */
function showsPending(text: string, extra: ExtraMessageData | undefined): boolean {
  const hasMedia = Boolean(extra?.attachmentIds?.length || extra?.gifUrl || extra?.stickerId)
  return Boolean(text.trim()) && !hasMedia && !isNonMessageCommand(text.trim())
}

/** A espera do modo lento depois do envio: a vez contou, ou o servidor disse quanto falta. */
function countTurn(room: string, rule: SlowmodeRule, text: string, outcome: SendOutcome): void {
  if (typeof outcome === 'object' && 'slowmode' in outcome) blockRoom(room, outcome.slowmode)
  else if (outcome === 'ok' && locksAfterSend(rule, text)) blockRoom(room, rule.seconds)
}

/** O envio terminou: a mensagem entrou, ficou no chat como "Não enviada" ou volta para o campo (com a resposta). */
function settle(room: string, localId: string | null, reply: Message | null, outcome: SendOutcome): SendOutcome {
  if (outcome === 'ok') {
    if (localId) confirmPending(room, localId)
    return outcome
  }
  if (localId && isRetryReason(outcome)) {
    failPending(room, localId, retryText(outcome, useNetworkStore.getState().online))
    return 'kept'
  }
  if (localId) discardPending(room, localId)
  // A resposta escolhida enquanto o envio ia tem prioridade.
  if (reply) replyDrafts.update(room, (now) => now ?? reply)
  return outcome
}

/**
 * Envio do chat sem esperar o servidor: a mensagem de texto aparece na hora como "Enviando…", a barra "Respondendo a"
 * some, e a próxima já pode ser escrita. Uma vai depois da outra, na ordem em que foram escritas.
 */
export function useOutbox(room: string, send: RoomSender, rule: SlowmodeRule): RoomSender {
  const last = useRef<Promise<unknown>>(Promise.resolve())
  const { seconds, exempt } = rule

  const deliver = useCallback<RoomSender>(
    async (text, extra) => {
      const outcome = await send(text, extra)
      countTurn(room, { seconds, exempt }, text, outcome)
      return outcome
    },
    [room, send, seconds, exempt]
  )
  useEffect(() => registerSender(room, deliver), [room, deliver])

  return useCallback<RoomSender>(
    (text, extra) => {
      const reply = replyDrafts.get(room)
      replyDrafts.update(room, null)
      const localId = showsPending(text, extra) ? addPending(room, { content: text.trim(), replyToId: reply?.id ?? null, mentionRoleIds: extra?.mentionRoleIds ?? [] }) : null
      const result = last.current.then(() => deliver(text, reply ? { ...extra, replyToId: reply.id } : extra)).then((outcome) => settle(room, localId, reply, outcome))
      last.current = result.catch(() => {})
      return result
    },
    [room, deliver]
  )
}
