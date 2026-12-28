import { showToast } from '../../../shared/store/toastStore'
import { useNotifySettingsStore } from '../../notifications/store/notifySettingsStore'
import { useServerStore } from '../../servers/store/serverStore'
import type { OfficialServer } from '../api/officialServer'
import { useOfficialServerStore } from '../store/officialServerStore'
import { officialErrorMessage } from './officialCopy'

/** Abre o servidor oficial; quem saiu entra de novo antes. */
export async function openOfficial(server: OfficialServer, go: (path: string) => void): Promise<void> {
  const path = `/servers/${server.server_id}`
  if (server.is_member) return go(path)
  try {
    await useOfficialServerStore.getState().join()
    // A lista e as notificações dele (só menções) chegam antes de a tela abrir.
    await Promise.all([useServerStore.getState().fetchServers(), useNotifySettingsStore.getState().fetchSettings()])
    showToast.success(`Você entrou em ${server.name}!`)
    go(path)
  } catch (err) {
    showToast.error(officialErrorMessage(err, 'Não foi possível entrar no servidor. Tente de novo.'))
  }
}
