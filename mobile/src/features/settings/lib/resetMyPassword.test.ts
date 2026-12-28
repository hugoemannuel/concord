import { resetPassword } from '../../auth/api/auth'
import { useAuthStore } from '../../auth/store/authStore'
import { leaveDevice } from './leaveDevice'
import { resetMyPassword } from './resetMyPassword'

jest.mock('../../auth/lib/secureTokens')
jest.mock('../../auth/api/auth', () => ({ resetPassword: jest.fn() }))
jest.mock('./leaveDevice', () => ({ leaveDevice: jest.fn() }))

describe('resetMyPassword', () => {
  beforeEach(() => jest.clearAllMocks())

  it('quem estava na conta sai (as sessões acabaram) e o login dá o aviso', async () => {
    useAuthStore.setState({ status: 'signedIn' })
    await resetMyPassword('t', 'nova-senha')
    expect(resetPassword).toHaveBeenCalledWith('t', 'nova-senha')
    expect(leaveDevice).toHaveBeenCalled()
    expect(useAuthStore.getState().notice).toBe('Senha trocada! Agora é só entrar com a nova.')
  })

  it('não trocou: ninguém sai da conta', async () => {
    useAuthStore.setState({ status: 'signedIn' })
    jest.mocked(resetPassword).mockRejectedValueOnce(new Error('x'))
    await expect(resetMyPassword('t', 'nova-senha')).rejects.toThrow('x')
    expect(leaveDevice).not.toHaveBeenCalled()
  })
})
