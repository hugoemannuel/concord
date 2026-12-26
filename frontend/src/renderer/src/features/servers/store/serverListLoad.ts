import type { Server } from '../api/servers'
import { listServers } from '../api/servers'
import { onServerDetailFailed } from '../lib/serverDetails'
import { useAuthStore } from '../../auth/store/authStore'
import { sessionGuard } from '../../auth/lib/sessionGuard'
import { createListLoader, type ListLoader } from '../../../shared/lib/listLoader'
import { wsOpenSince } from '../../../shared/store/connectionStore'

// A leitura da lista de servidores (GET /servers), tirada do serverStore: quando
// pedir, quem avisar que ela chegou e a releitura ao voltar para a janela.

const readListeners = new Set<() => void>()

/** Avisa quando a lista chega do servidor (não quando um evento muda um item). */
export function onServerListRead(listener: () => void): () => void {
  readListeners.add(listener)
  return () => void readListeners.delete(listener)
}

/** Busca e grava a lista; na falha grava vazia, que encerra o skeleton. true = chegou. */
async function readServers(
  apply: (servers: Server[]) => void,
  isCurrent: () => boolean
): Promise<boolean> {
  const sameSession = sessionGuard()
  try {
    const servers = await listServers()
    if (!sameSession() || !isCurrent()) return false
    apply(Array.isArray(servers) ? servers : [])
    readListeners.forEach((listener) => listener())
    return true
  } catch {
    if (sameSession() && isCurrent()) apply([])
    return false
  }
}

/** `load` relê sempre; `refresh`, só se a lista puder estar velha (é o que o foco usa). */
export function createServerList(apply: (servers: Server[]) => void): ListLoader {
  const list = createListLoader({
    run: (isCurrent) => readServers(apply, isCurrent),
    liveSince: wsOpenSince
  })
  onServerDetailFailed(list.incomplete)
  if (typeof window !== 'undefined') {
    window.addEventListener('focus', () => {
      if (useAuthStore.getState().accessToken) void list.refresh()
    })
  }
  return list
}
