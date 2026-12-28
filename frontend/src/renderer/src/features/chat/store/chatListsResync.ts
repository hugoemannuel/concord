import { sessionGuard } from '../../auth/lib/sessionGuard'
import { useFriendStore } from '../../friends/store/friendStore'
import { useLevelStore } from '../../levels/store/levelStore'
import { useServerStore } from '../../servers/store/serverStore'
import type { ChatState } from './chatStore'

// Releitura das listas e da presença quando a conexão volta.

type Get = () => Pick<
  ChatState,
  'presence' | 'channelsByServer' | 'fetchConversations' | 'fetchPresenceFor' | 'fetchChannelsForServers'
>

/**
 * As listas esperam os outros apps reconectarem também (no deploy todos caem juntos): lida
 * cedo demais, a presença mostraria todo mundo offline por um instante.
 */
const LISTS_RESYNC_DELAY_MS = 3000
/** E cada app sorteia mais um pouco: centenas deles pedindo tudo no mesmo segundo travam o servidor. */
const LISTS_RESYNC_SPREAD_MS = 3000

export const listsResyncDelay = (random: () => number = Math.random): number =>
  Math.round(LISTS_RESYNC_DELAY_MS + random() * LISTS_RESYNC_SPREAD_MS)

async function refreshLists(get: Get): Promise<void> {
  const servers = useServerStore.getState()
  const currentServerId = servers.currentServer?.id
  await Promise.all([
    get().fetchConversations(),
    get().fetchPresenceFor(Object.keys(get().presence)),
    get().fetchChannelsForServers(Object.keys(get().channelsByServer)),
    servers.fetchServers(),
    currentServerId ? servers.fetchChannels(currentServerId) : Promise.resolve(),
    useFriendStore.getState().loadAll(),
    useLevelStore.getState().loadMe()
  ])
}

let timer: ReturnType<typeof setTimeout> | null = null

export function cancelListsResync(): void {
  if (timer) clearTimeout(timer)
  timer = null
}

/** Relê as listas daqui a pouco; quedas seguidas viram uma releitura só. */
export function scheduleListsResync(get: Get): void {
  const sameSession = sessionGuard()
  cancelListsResync()
  timer = setTimeout(() => {
    timer = null
    if (sameSession()) void refreshLists(get)
  }, listsResyncDelay())
}
