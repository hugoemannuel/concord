import { showToast } from '../../../shared/store/toastStore'
import type { ChannelLayout } from '../api/channels'
import { useServersStore } from '../store/serversStore'
import { createCategoryLayoutSaver, type CategoryLayoutSaver } from './categoryLayoutSaver'
import { layoutSaveErrorText } from './layoutSaveQueue'

// A organização dos canais no app: muda na tela na hora, grava um pedido por vez e volta atrás se o servidor recusar.

const savers = new Map<string, CategoryLayoutSaver>()
/** As organizações feitas aqui, ainda sem a revisão do servidor: não servem de ponto de volta. */
const optimistic = new WeakSet<ChannelLayout>()

function saverOf(serverId: string): CategoryLayoutSaver {
  const known = savers.get(serverId)
  if (known) return known
  const created = createCategoryLayoutSaver(serverId)
  savers.set(serverId, created)
  return created
}

const show = (serverId: string, layout: ChannelLayout | null): void => useServersStore.setState((s) => ({ layoutByServer: { ...s.layoutByServer, [serverId]: layout } }))

export function saveChannelLayout(serverId: string, next: ChannelLayout): void {
  const saver = saverOf(serverId)
  const current = useServersStore.getState().layoutByServer[serverId]
  if (current && !saver.busy() && !optimistic.has(current)) saver.confirm(current)
  optimistic.add(next)
  show(serverId, next)
  const reload = (): void => void useServersStore.getState().loadChannels(serverId)
  saver.submit(next, {
    onIdle: reload,
    onFailed: (confirmed, err) => {
      if (confirmed) show(serverId, confirmed)
      showToast(layoutSaveErrorText(err), 'error')
      reload()
    }
  })
}
