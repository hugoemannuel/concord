import { loadTokens } from '../../auth/lib/secureTokens'
import { useAuthStore } from '../../auth/store/authStore'
import { session } from '../../../shared/api/session'
import { ensureTaskSession } from './taskSession'

jest.mock('../../auth/lib/secureTokens')

const load = jest.mocked(loadTokens)

beforeEach(() => {
  jest.clearAllMocks()
  useAuthStore.setState(useAuthStore.getInitialState(), true)
})

describe('ensureTaskSession', () => {
  it('app recém-aberto pela tarefa: carrega a sessão salva e liga o cliente HTTP', async () => {
    load.mockResolvedValue({ accessToken: 'a', refreshToken: 'r' })
    await expect(ensureTaskSession()).resolves.toBe(true)
    expect(useAuthStore.getState()).toMatchObject({ status: 'signedIn', accessToken: 'a' })
    expect(session().tokens()).toEqual({ accessToken: 'a', refreshToken: 'r' })
  })

  it('app já logado: não relê o secure-store', async () => {
    useAuthStore.setState({ status: 'signedIn', accessToken: 'x', refreshToken: 'y' })
    await expect(ensureTaskSession()).resolves.toBe(true)
    expect(load).not.toHaveBeenCalled()
  })

  it('sem sessão salva: não dá para responder', async () => {
    load.mockResolvedValue({ accessToken: null, refreshToken: null })
    await expect(ensureTaskSession()).resolves.toBe(false)
  })
})
