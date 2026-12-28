import { useEffect, useMemo } from 'react'
import { useBasePackStore } from '../../emojis/store/basePackStore'
import { useCustomEmojisStore } from '../../emojis/store/customEmojisStore'
import { useServersStore } from '../../servers/store/serversStore'
import type { ComposerToken } from '../lib/composerToken'
import { channelSuggestions, emojiSuggestions, type TokenSuggestion } from '../lib/tokenSuggestions'

const NOTHING: never[] = []

/** O que sugerir para o "#canal" ou ":emoji" que está sendo digitado (o "@" tem a lista dele). */
export function useTokenSuggestions(token: ComposerToken | null, serverId: string | null | undefined, allowExternal: boolean): TokenSuggestion[] {
  const channels = useServersStore((s) => (serverId ? s.channelsByServer[serverId] : undefined)) ?? NOTHING
  const groups = useCustomEmojisStore((s) => s.groups)
  const categories = useBasePackStore((s) => s.categories)
  const typingEmoji = token?.kind === 'emoji'

  // Quem ainda não abriu o seletor: carrega na primeira vez que digita ":".
  useEffect(() => {
    if (!typingEmoji) return
    void useBasePackStore.getState().ensure()
    if (useCustomEmojisStore.getState().status === 'idle') void useCustomEmojisStore.getState().load()
  }, [typingEmoji])

  return useMemo(() => {
    if (token?.kind === 'channel') return channelSuggestions(token.query, channels)
    if (token?.kind !== 'emoji') return NOTHING
    const usable = groups.filter((g) => allowExternal || g.server.id === serverId).flatMap((g) => g.items)
    return emojiSuggestions(token.query, usable, categories)
  }, [token, channels, groups, categories, serverId, allowExternal])
}
