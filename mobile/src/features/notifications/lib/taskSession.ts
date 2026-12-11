import { bindAuthSession } from '../../auth/lib/bindAuthSession'
import { useAuthStore } from '../../auth/store/authStore'

/**
 * Sessão para a tarefa em segundo plano: com o app fechado o JS acabou de subir, sem
 * tokens no store e sem o cliente HTTP ligado. Devolve se há conta logada.
 */
export async function ensureTaskSession(): Promise<boolean> {
  if (useAuthStore.getState().status !== 'signedIn') await useAuthStore.getState().restore()
  bindAuthSession()
  return useAuthStore.getState().status === 'signedIn'
}
