import { showToast } from '../../../shared/store/toastStore'
import { syncChannelWithCategory } from '../api/categories'
import { setPrimaryChannel } from '../api/servers'
import { useServersStore } from '../store/serversStore'
import { actionErrorMessage } from './permissionErrors'

/** O canal volta a seguir a categoria; o erro vira aviso. */
export async function syncWithCategory(serverId: string, channelId: string): Promise<void> {
  try {
    await syncChannelWithCategory(serverId, channelId)
    await useServersStore.getState().loadChannels(serverId)
    showToast('Canal sincronizado com a categoria.')
  } catch (err) {
    showToast(actionErrorMessage(err, 'Não foi possível sincronizar o canal.'), 'error')
  }
}

/** Escolhe o canal que recebe os avisos do servidor. */
export async function makePrimary(serverId: string, channel: { id: string; name: string }): Promise<void> {
  try {
    useServersStore.getState().replaceServer(await setPrimaryChannel(serverId, channel.id))
    showToast(`#${channel.name} agora é o canal principal.`)
  } catch (err) {
    showToast(actionErrorMessage(err, 'Não foi possível mudar o canal principal.'), 'error')
  }
}
