import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { ApiError } from '../../../shared/api/client'
import { onWsEvent } from '../../../shared/api/ws'
import { useAuthStore } from '../../auth/store/authStore'
import { useServersStore } from '../../servers/store/serversStore'
import { countPurge, getPurgeProgress, getPurgeTargets, startPurge } from '../api/messagePurge'
import { PurgeMessagesSheet } from './PurgeMessagesSheet'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../api/messagePurge', () => ({
  getPurgeTargets: jest.fn(),
  countPurge: jest.fn(),
  startPurge: jest.fn(),
  getPurgeProgress: jest.fn()
}))

const mocked = <T extends (...a: never[]) => unknown>(f: T) => f as unknown as jest.Mock

beforeEach(() => {
  jest.clearAllMocks()
  mocked(getPurgeTargets).mockResolvedValue({
    servers: [
      { id: 's1', name: 'Salinha', icon_url: null },
      { id: 's2', name: 'Antigo', icon_url: null, left: true }
    ],
    dms: []
  })
  mocked(countPurge).mockResolvedValue(312)
  mocked(getPurgeProgress).mockResolvedValue({ remaining: 0 })
})

const confirm = () => screen.getByRole('button', { name: /^Apagar \d/ })

async function fillAll(): Promise<void> {
  await screen.findByText('312 mensagens')
  await fireEvent.changeText(screen.getByLabelText('Senha atual'), 'segredo')
  await fireEvent(screen.getByRole('switch'), 'valueChange', true)
}

describe('PurgeMessagesSheet', () => {
  it('só libera o botão com senha e a confirmação', async () => {
    await render(<PurgeMessagesSheet onClose={jest.fn()} />)
    await screen.findByText('312 mensagens')
    expect(confirm()).toBeDisabled()
    await fillAll()
    expect(confirm()).toBeEnabled()
  })

  it('contagem zero', async () => {
    mocked(countPurge).mockResolvedValue(0)
    await render(<PurgeMessagesSheet onClose={jest.fn()} />)
    expect(await screen.findByText('Nenhuma mensagem sua nesse alcance.')).toBeTruthy()
  })

  it('"Um servidor" lista quem a pessoa saiu e conta o escolhido', async () => {
    await render(<PurgeMessagesSheet onClose={jest.fn()} />)
    await fireEvent.press(await screen.findByRole('button', { name: 'Um servidor' }))
    expect(await screen.findByText('Antigo · você saiu')).toBeTruthy()
    await fireEvent.press(screen.getByRole('button', { name: 'Salinha' }))
    await waitFor(() => expect(countPurge).toHaveBeenLastCalledWith({ where: 'server', targetId: 's1', since: 'all' }))
  })

  it('abre no progresso se já houver limpeza', async () => {
    mocked(getPurgeProgress).mockResolvedValue({ remaining: 192, total: 312 })
    await render(<PurgeMessagesSheet onClose={jest.fn()} />)
    expect(await screen.findByText(/120 de 312/)).toBeTruthy()
  })

  it('senha errada', async () => {
    mocked(startPurge).mockRejectedValue(new ApiError(403, 'x', 'wrong_password'))
    await render(<PurgeMessagesSheet onClose={jest.fn()} />)
    await fillAll()
    await fireEvent.press(confirm())
    expect(await screen.findByText('Senha incorreta.')).toBeTruthy()
  })

  it('confirmando, vai para o progresso', async () => {
    mocked(startPurge).mockResolvedValue(312)
    await render(<PurgeMessagesSheet onClose={jest.fn()} />)
    await fillAll()
    await fireEvent.press(confirm())
    expect(await screen.findByText(/0 de 312/)).toBeTruthy()
    expect(startPurge).toHaveBeenCalledWith({ where: 'all', since: 'all' }, 'segredo')
  })

  it('ao começar, avisa o chat aberto do que saiu', async () => {
    useAuthStore.setState({ user: { id: 'eu' } as never })
    useServersStore.setState({ channelsByServer: { s1: [{ id: 'c1', server_id: 's1', name: 'geral', type: 'text', created_by: 'x', created_at: '', updated_at: '' }] } })
    mocked(startPurge).mockResolvedValue(312)
    const heard = jest.fn()
    const off = onWsEvent(heard)
    await render(<PurgeMessagesSheet onClose={jest.fn()} />)
    await fireEvent.press(await screen.findByRole('button', { name: 'Um servidor' }))
    await fireEvent.press(await screen.findByRole('button', { name: 'Salinha' }))
    await fillAll()
    await fireEvent.press(confirm())
    await screen.findByText(/0 de 312/)
    off()
    expect(heard).toHaveBeenCalledWith({
      type: 'local:messages:purged',
      payload: { purge: expect.objectContaining({ me: 'eu', channelIds: ['c1'], scope: { where: 'server', targetId: 's1', since: 'all' } }) }
    })
  })
})
