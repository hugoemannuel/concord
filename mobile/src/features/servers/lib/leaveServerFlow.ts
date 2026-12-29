import { showToast } from '../../../shared/store/toastStore'
import type { Server } from '../api/servers'
import { useServersStore } from '../store/serversStore'

const errorText = (err: unknown, fallback: string): string => (err instanceof Error && err.message ? err.message : fallback)

/** Sair ou apagar deu certo: some da lista (a tela volta ao primeiro servidor ou às DMs). */
export async function removeAfter(action: Promise<void>, server: Server, fallback: string, success?: string): Promise<void> {
  try {
    await action
    useServersStore.getState().removeServer(server.id)
    if (success) showToast(success)
  } catch (err) {
    showToast(errorText(err, fallback), 'error')
  }
}
