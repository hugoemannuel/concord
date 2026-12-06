import { useAuthStore, type User } from '../../auth/store/authStore'
import { changeMyStatus } from './myStatus'

const me: User = { id: 'u1', username: 'ana', display_name: 'Ana', email: 'a@b.co', status: 'online' }

describe('changeMyStatus', () => {
  beforeEach(() => {
    useAuthStore.setState({ ...useAuthStore.getInitialState(), status: 'signedIn', user: me })
  })

  it('troca na hora e fica com o que o servidor gravou', async () => {
    const save = jest.fn().mockResolvedValue({ ...me, status: 'dnd' })
    const done = changeMyStatus('dnd', { save, notify: jest.fn() })
    expect(useAuthStore.getState().user?.status).toBe('dnd')
    await done
    expect(save).toHaveBeenCalledWith('dnd')
    expect(useAuthStore.getState().user?.status).toBe('dnd')
  })

  it('servidor recusou: volta ao de antes e avisa', async () => {
    const notify = jest.fn()
    await changeMyStatus('invisible', { save: jest.fn().mockRejectedValue(new Error('x')), notify })
    expect(useAuthStore.getState().user?.status).toBe('online')
    expect(notify).toHaveBeenCalledWith('Não foi possível mudar o status.', 'error')
  })

  it('o mesmo status de agora não chama o servidor', async () => {
    const save = jest.fn()
    await changeMyStatus('online', { save, notify: jest.fn() })
    expect(save).not.toHaveBeenCalled()
  })
})
