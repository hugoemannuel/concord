import { useEffect } from 'react'
import { useServerStore } from '../../servers/store/serverStore'
import { useChannelNameStore } from '../../servers/store/channelNameStore'
import { channelNameIn, learnOpenServer, watchChannelNames } from '../lib/callChannelNames'

/**
 * Nome do canal da chamada, de qualquer tela (null enquanto não se sabe). No
 * servidor aberto vem do serverStore; fora dele, da lista do servidor da
 * chamada, buscada de novo quando um canal muda ou quando ela pode estar velha.
 */
export function useCallChannelName(
  serverId: string | null,
  channelId: string | null
): string | null {
  const openChannels = useServerStore((s) =>
    serverId && s.currentServer?.id === serverId ? s.channels : null
  )
  const cached = useChannelNameStore((s) =>
    serverId && channelId ? s.nameOf(serverId, channelId) : null
  )
  const fetchedAt = useChannelNameStore((s) => (serverId ? s.fetchedAt[serverId] : undefined))

  useEffect(() => {
    if (serverId && openChannels) learnOpenServer(serverId, openChannels)
  }, [serverId, openChannels])

  const awayFrom = channelId && openChannels === null ? serverId : null
  useEffect(
    () => (awayFrom ? watchChannelNames(awayFrom, fetchedAt) : undefined),
    [awayFrom, fetchedAt]
  )

  return channelNameIn(openChannels, serverId, channelId) ?? cached
}
