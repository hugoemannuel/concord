import { logout as logoutRequest } from '../../auth/api/auth'
import { useAuthStore } from '../../auth/store/authStore'
import { callController } from '../../call/lib/callRuntime'
import { pushRegistration } from '../../notifications/lib/pushSession'

export interface SignOutSteps {
  logout?: () => Promise<void>
  /** Tira o aparelho do push desta conta; precisa rodar antes de a sessão acabar. */
  forgetPush?: () => Promise<void>
  /** Sai da chamada em andamento; também precisa rodar antes de a sessão acabar. */
  leaveCall?: () => Promise<void>
}

/** Sair da conta neste aparelho: larga a chamada e o push antes de encerrar a sessão. */
export async function signOutHere({ logout = logoutRequest, forgetPush = pushRegistration.forget, leaveCall = callController.leave }: SignOutSteps = {}): Promise<void> {
  await leaveCall().catch(() => {})
  await forgetPush().catch(() => {})
  // Avisa o servidor, mas sair do aparelho não depende dele estar no ar.
  await logout().catch(() => {})
  await useAuthStore.getState().signOut()
}
