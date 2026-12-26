import { listChannels, type Channel } from '../../servers/api/channels'
import {
  CHANNEL_NAMES_TTL_MS,
  channelNamesStale,
  useChannelNameStore
} from '../../servers/store/channelNameStore'
import { wsOpenSince } from '../../../shared/store/connectionStore'

// De onde vem o nome do canal da call quando o servidor dela não é o aberto.

/** Servidores com a lista de canais a caminho (um pedido de cada vez). */
const inFlight = new Set<string>()

function fetchNames(serverId: string): void {
  if (inFlight.has(serverId)) return
  inFlight.add(serverId)
  const revision = (): number | undefined => useChannelNameStore.getState().revision[serverId]
  const before = revision()
  listChannels(serverId)
    .then((channels) => {
      if (revision() === before) useChannelNameStore.getState().learn(serverId, channels)
    })
    .catch(() => {
      // fica o nome que já havia (ou "Canal de voz"); tenta de novo depois
    })
    .finally(() => {
      inFlight.delete(serverId)
      // Um canal mudou com a busca no ar: a resposta pode ser de antes.
      if (revision() !== before) fetchNames(serverId)
    })
}

/**
 * Busca se nunca buscou ou se um evento invalidou, e de novo quando a lista
 * puder estar velha (`fetchedAt` = quando ela chegou). Devolve o "desligar".
 */
export function watchChannelNames(serverId: string, fetchedAt: number | undefined): () => void {
  const check = (): void => {
    if (channelNamesStale(fetchedAt, Date.now(), wsOpenSince())) fetchNames(serverId)
  }
  check()
  const timer = setInterval(check, CHANNEL_NAMES_TTL_MS)
  return () => clearInterval(timer)
}

/**
 * Servidor aberto: a lista dele já está fresca, vira o cache. (Logo depois de
 * trocar de servidor a lista ainda pode ser a do anterior: ignora.)
 */
export function learnOpenServer(serverId: string, channels: Channel[]): void {
  const mine = channels.filter((c) => c.server_id === serverId)
  if (mine.length > 0) useChannelNameStore.getState().learn(serverId, mine)
}

/** O nome do canal na lista do servidor aberto (null = outro servidor aberto). */
export function channelNameIn(
  channels: Channel[] | null,
  serverId: string | null,
  channelId: string | null
): string | undefined {
  return channels?.find((c) => c.id === channelId && c.server_id === serverId)?.name
}
