import { showToast } from '../../../shared/store/toastStore'
import { useBoasVindasStore } from '../../boasvindas/store/boasVindasStore'
import { useChatStore } from '../../chat/store/chatStore'
import { useServerStore } from '../../servers/store/serverStore'
import type { OfficialServer } from '../api/officialServer'
import { useOfficialServerStore } from '../store/officialServerStore'
import { COMING_BACK, officialErrorMessage } from './officialCopy'

/** Manda a resposta à janela da primeira abertura. false: não deu, e ela continua aberta. */
export async function answerIntro(server: OfficialServer, stay: boolean, go: (path: string) => void): Promise<boolean> {
  try {
    // Antes de a janela fechar: num intervalo entre as duas, um anúncio do app apareceria no meio.
    if (stay) await useBoasVindasStore.getState().load(server.server_id).catch(() => {})
    await useOfficialServerStore.getState().answer(stay)
  } catch (err) {
    showToast.error(officialErrorMessage(err, 'Não foi possível responder agora. Tente de novo.'))
    return false
  }
  if (!stay) {
    useServerStore.getState().removeLocalServer(server.server_id)
    useChatStore.getState().handleServerDeleted(server.server_id)
    go('/friends')
    showToast.success(`Você saiu de ${server.name}. ${COMING_BACK}`)
  }
  return true
}
