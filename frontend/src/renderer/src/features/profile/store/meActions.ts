import { logout, logoutAll } from '../../auth/api/auth'
import { changePassword } from '../../auth/api/account'
import { clearSession } from '../../../shared/api/client'
import { setStatus } from '../api/users'
import type { ChosenStatus } from '../../friends/lib/presenceStatus'
import router from '../../../app/router'
import { useAuthStore } from '../../auth/store/authStore'
import { useBoasVindasStore } from '../../boasvindas/store/boasVindasStore'
import { useChannelNameStore } from '../../servers/store/channelNameStore'
import { useChatStore } from '../../chat/store/chatStore'
import { endSessionState } from '../../auth/store/sessionEnd'
import { useFriendStore } from '../../friends/store/friendStore'
import { useProfileCardStore } from './profileCardStore'
import { useMemberProfileStore } from '../../memberProfiles/store/memberProfileStore'
import { useProfileStore } from './profileStore'
import { useServerStore } from '../../servers/store/serverStore'
import { useSettingsStore } from '../../settings/store/settingsStore'
import { showToast } from '../../../shared/store/toastStore'
import { errorMessage } from '../../../shared/lib/errorMessage'

// Ações da própria pessoa usadas pela barra de baixo, pelo cartão de perfil e
// pelas Configurações.

/**
 * Sai da conta: encerra a sessão no servidor (se der) e limpa tudo local.
 * loginPath: quem troca de conta no meio de algo volta para lá depois de entrar.
 */
export async function logoutAndReset(loginPath = '/login'): Promise<void> {
  // Antes de fechar o WebSocket: o aviso de saída da chamada vai por ele, e a
  // chamada (microfone, LiveKit) não pode passar para a próxima conta.
  const refreshToken = useAuthStore.getState().refreshToken
  endSessionState()
  try {
    await logout(refreshToken)
  } catch {
    // Limpa a sessão local mesmo assim.
  } finally {
    await resetLocalSession(loginPath)
  }
}

/** Limpa tudo o que é da conta neste app e volta para o login. */
async function resetLocalSession(loginPath = '/login'): Promise<void> {
  useFriendStore.getState().reset()
  useServerStore.getState().reset()
  useProfileStore.getState().reset()
  useMemberProfileStore.getState().reset()
  useChannelNameStore.getState().reset()
  useBoasVindasStore.getState().reset()
  useChatStore.getState().disconnect()
  useProfileCardStore.getState().close()
  useSettingsStore.getState().forceClose()
  await clearSession()
  void router.navigate(loginPath)
}

/**
 * Troca a senha. O servidor encerra todas as sessões (inclusive esta), então
 * a pessoa vai para o login e entra de novo com a senha nova.
 */
export async function changeMyPassword(newPassword: string, password: string): Promise<void> {
  await changePassword(password, newPassword)
  await endLocalSession()
}

/** Sai de todos os dispositivos; erro do servidor sobe para quem chamou. */
export async function logoutEverywhere(): Promise<void> {
  await logoutAll()
  await endLocalSession()
}

/**
 * A conta foi excluída (ou todas as sessões encerradas): o servidor já não
 * aceita os tokens, então só limpa o local, sem chamar o /auth/logout.
 */
export async function endLocalSession(): Promise<void> {
  endSessionState()
  await resetLocalSession()
}

/** Põe o status no usuário logado agora (se ainda houver um). */
function patchMyStatus(status: ChosenStatus | undefined): void {
  const { user, setUser } = useAuthStore.getState()
  if (user) setUser({ ...user, status })
}

/** Troca o status na hora e desfaz se o servidor recusar. */
export async function changeMyStatus(status: ChosenStatus): Promise<void> {
  const user = useAuthStore.getState().user
  if (!user || user.status === status) return
  const previous = user.status
  patchMyStatus(status)
  try {
    const saved = await setStatus(status)
    patchMyStatus(saved.status ?? status)
  } catch (err) {
    patchMyStatus(previous)
    showToast.error(errorMessage(err, 'Não foi possível mudar o status.'))
  }
}
