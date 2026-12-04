import { useCallback, useMemo } from 'react'
import { createPoll, endPoll, votePoll } from '../api/polls'
import type { RoomRef } from '../api/messageActions'
import type { CreatePollInput, Message, Poll } from '../api/messages'

/** Votar, encerrar e criar enquete na sala; a resposta já atualiza a enquete (o message:poll:update confirma). */
export function usePollActions(room: RoomRef, patchMessage: (messageId: string, change: (m: Message) => Message) => void) {
  const apply = useCallback((messageId: string, poll: Poll) => patchMessage(messageId, (m) => ({ ...m, poll })), [patchMessage])
  const vote = useCallback(async (message: Message, answerIds: number[]) => apply(message.id, await votePoll(room, message.id, answerIds)), [room, apply])
  const end = useCallback(async (message: Message) => apply(message.id, await endPoll(room, message.id)), [room, apply])
  const create = useCallback(async (input: CreatePollInput) => {
    await createPoll(room, input)
  }, [room])
  return useMemo(() => ({ votePoll: vote, endPoll: end, createPoll: create }), [vote, end, create])
}
