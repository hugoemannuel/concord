import { memo, useMemo } from 'react'
import { API_BASE_URL } from '../../../shared/lib/config'
import type { Message } from '../../chat/api/messages'
import { embedViews } from '../lib/embedView'
import { hasRichContent } from '../lib/richMessage'
import { EmbedCard } from './EmbedCard'
import { MessageComponents } from './MessageComponents'

const roomOf = (m: Message): string => (m.channel_id ? `channel:${m.channel_id}` : `conversation:${m.conversation_id}`)

interface RichContentProps {
  message: Message
  /** Sala da mensagem; sem ela, a do canal ou conversa da própria mensagem. */
  room?: string
  /** Em resposta efêmera: a interação que a criou. */
  interactionId?: string
}

/** Cartões e botões de uma mensagem de bot ou webhook; nas outras, nada. */
export const RichContent = memo(function RichContent({ message, room, interactionId }: RichContentProps) {
  const embeds = useMemo(() => embedViews(message.embeds, API_BASE_URL), [message.embeds])
  if (!hasRichContent(message)) return null
  return (
    <>
      {embeds.map((view, i) => (
        <EmbedCard key={i} view={view} />
      ))}
      <MessageComponents message={message} room={room ?? roomOf(message)} interactionId={interactionId} />
    </>
  )
})
