import { resetPassword } from '../../auth/api/auth'
import { useAuthStore } from '../../auth/store/authStore'
import { leaveDevice } from './leaveDevice'

/** Senha nova pelo link do e-mail. O servidor encerra todas as sessões: quem estava na conta aqui sai e entra com a nova. */
export async function resetMyPassword(token: string, password: string): Promise<void> {
  await resetPassword(token, password)
  if (useAuthStore.getState().status === 'signedIn') await leaveDevice()
  useAuthStore.setState({ notice: 'Senha trocada! Agora é só entrar com a nova.' })
}
