import { changePassword } from '../../auth/api/account'
import { useAuthStore } from '../../auth/store/authStore'
import { leaveDevice } from './leaveDevice'

/**
 * Troca a senha. O servidor encerra todas as sessões (inclusive esta), então a pessoa sai e a tela
 * de login, que é o que ela vê em seguida, dá o aviso.
 */
export async function changeMyPassword(newPassword: string, password: string): Promise<void> {
  await changePassword(password, newPassword)
  await leaveDevice()
  useAuthStore.setState({ notice: 'Senha trocada! Entre de novo com a senha nova.' })
}
