import { useChatStore } from '../../chat/store/chatStore'
import { usePendingCountsStore } from '../../joinrequests/store/pendingCountsStore'
import { useProposalStore } from '../../proposals/store/proposalStore'
import { useMyRolesStore } from '../store/myRolesStore'
import { useServerLayoutStore } from '../store/serverLayoutStore'
import { onServerListRead } from '../store/serverListLoad'
import { serverList, useServerStore } from '../store/serverStore'

const serverIds = (): string[] => useServerStore.getState().servers.map((s) => s.id)

const sameIds = (a: string[], b: string[]): boolean =>
  a.length === b.length && a.every((id, i) => id === b[i])

/** Escuta em tempo real os servidores que entraram e larga os que saíram. */
function followServers(before: string[], after: string[]): void {
  const chat = useChatStore.getState()
  before.filter((id) => !after.includes(id)).forEach((id) => chat.closeServer(id))
  after.filter((id) => !before.includes(id)).forEach((id) => chat.openServer(id))
}

/** O que a barra mostra de cada servidor: canais (não lidos), meus cargos e pedidos de entrada. */
function loadRailDetails(ids: string[]): void {
  if (ids.length === 0) return
  void useChatStore.getState().fetchChannelsForServers(ids)
  void useMyRolesStore.getState().fetchMyRoles()
  void usePendingCountsStore.getState().load()
}

/**
 * Carrega o que a barra de servidores mostra e mantém a escuta de cada servidor
 * enquanto ela está montada. Relê canais, cargos e pedidos quando entra ou sai
 * um servidor e quando a lista chega de novo (reconexão, rede de segurança); um
 * servidor só editado (nome, ícone) não pede nada: o evento já trouxe tudo.
 */
export function startServerRailSync(): () => void {
  let ids: string[] = []
  let listRead = false
  let scheduled = false
  let stopped = false

  const sync = (): void => {
    scheduled = false
    if (stopped) return
    const next = serverIds()
    const changed = !sameIds(ids, next)
    // Na lista relida repete a escuta de todos: uma recusada por falha passageira volta.
    followServers(listRead ? ids.filter((id) => !next.includes(id)) : ids, next)
    if (changed || listRead) loadRailDetails(next)
    ids = next
    listRead = false
  }
  // A lista gravada e o aviso de que ela chegou vêm no mesmo tick: um sync só.
  const schedule = (): void => {
    if (scheduled) return
    scheduled = true
    queueMicrotask(sync)
  }

  const offStore = useServerStore.subscribe(schedule)
  const offRead = onServerListRead(() => {
    listRead = true
    schedule()
  })
  schedule()
  void serverList.refresh()
  void useServerLayoutStore.getState().fetchLayout()
  void useProposalStore.getState().fetchProposals()
  void useProposalStore.getState().fetchMentions()

  return () => {
    stopped = true
    offStore()
    offRead()
    followServers(ids, [])
  }
}
