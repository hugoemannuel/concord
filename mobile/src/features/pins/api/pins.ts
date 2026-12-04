import { request } from '../../../shared/api/client'
import type { Message, MessageAuthor } from '../../chat/api/messages'

export interface PinnedMessage extends Message {
  pinned_by?: MessageAuthor
  pinned_by_id?: string
  pinned_at: string
}

/** Fixadas do canal, a mais recente primeiro. */
export function listChannelPins(channelId: string): Promise<PinnedMessage[]> {
  return request<PinnedMessage[]>(`/channels/${channelId}/pins`)
}
