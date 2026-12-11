import { request } from '../../../shared/api/client'
import type { RoomRef } from './messageActions'
import type { CreatePollInput, Message, Poll } from './messages'

const roomPath = (room: RoomRef): string => (room.kind === 'channel' ? `/channels/${room.id}` : `/conversations/${room.id}`)

/** Publica uma enquete na sala (vira uma mensagem). */
export function createPoll(room: RoomRef, input: CreatePollInput): Promise<Message> {
  return request<Message>(`${roomPath(room)}/polls`, { method: 'POST', body: JSON.stringify(input) })
}

/** Troca o voto pelas respostas dadas; lista vazia remove o voto. */
export function votePoll(room: RoomRef, messageId: string, answerIds: number[]): Promise<Poll> {
  return request<Poll>(`${roomPath(room)}/messages/${messageId}/poll/votes`, { method: 'PUT', body: JSON.stringify({ answer_ids: answerIds }) })
}

/** Encerra a enquete (autor ou moderação). */
export function endPoll(room: RoomRef, messageId: string): Promise<Poll> {
  return request<Poll>(`${roomPath(room)}/messages/${messageId}/poll/end`, { method: 'POST' })
}
