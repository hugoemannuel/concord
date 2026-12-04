import { useEffect } from 'react'
import { useEmojiOrigins, requestEmojiOrigin } from '../store/emojiOrigins'
import { reactionEmojiId } from '../lib/emojiToken'
import { MessageText } from './MessageText'

const FALLBACK_NAME = 'emoji'

/** Nome legível da reação: o próprio emoji ou ":nome:" do personalizado (leitor de tela). */
export function useReactionLabel(emoji: string): string {
  const id = reactionEmojiId(emoji)
  const name = useEmojiOrigins((s) => (id ? s.byId[id]?.name : undefined))
  return id ? `:${name ?? FALLBACK_NAME}:` : emoji
}

/** Emoji de uma reação: Unicode como texto; personalizado (<:id>) como a imagem, igual no texto da mensagem. */
export function ReactionEmoji({ emoji }: { emoji: string }) {
  const id = reactionEmojiId(emoji)
  const name = useEmojiOrigins((s) => (id ? s.byId[id]?.name : undefined))
  useEffect(() => {
    if (id) requestEmojiOrigin(id)
  }, [id])
  return <MessageText content={id ? `<:${name ?? FALLBACK_NAME}:${id}>` : emoji} />
}
