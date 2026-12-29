import { fireEvent, render, screen } from '@testing-library/react-native'
import { showToast } from '../../../../shared/store/toastStore'
import { useAuthStore } from '../../../auth/store/authStore'
import { leaveServer, type Server } from '../../api/servers'
import { useServersStore } from '../../store/serversStore'
import { SuspendedServerView } from './SuspendedServerView'

jest.mock('../../api/servers')
jest.mock('../../../../shared/store/toastStore', () => ({ showToast: jest.fn() }))

const server: Server = { id: 's1', name: 'Clube', owner_id: 'ana', suspended_at: '2026-12-28T15:00:00Z', suspended_reason: 'Spam em massa' }
const leaveButton = () => screen.queryByRole('button', { name: 'Sair do servidor' })

beforeEach(() => {
  jest.clearAllMocks()
  useAuthStore.setState({ user: { id: 'bia', username: 'bia', display_name: 'Bia', email: 'b@b.co' } })
  useServersStore.setState({ servers: [server] })
})

describe('SuspendedServerView', () => {
  it('diz o que houve, o motivo e o que acontece se voltar', async () => {
    await render(<SuspendedServerView server={server} />)
    expect(screen.getByRole('header', { name: 'Este servidor foi suspenso' })).toBeOnTheScreen()
    for (const text of ['Clube', 'O acesso a este servidor foi bloqueado pela equipe da Salinha.', 'Motivo', 'Spam em massa', 'Se o servidor for reativado pela equipe, os canais e as mensagens voltam ao normal.']) {
      expect(screen.getByText(text)).toBeOnTheScreen()
    }
  })

  it('sem motivo, diz que não foi informado', async () => {
    await render(<SuspendedServerView server={{ ...server, suspended_reason: '  ' }} />)
    expect(screen.getByText('Nenhum motivo informado.')).toBeOnTheScreen()
  })

  it('o dono não sai', async () => {
    await render(<SuspendedServerView server={{ ...server, owner_id: 'bia' }} />)
    expect(leaveButton()).toBeNull()
  })

  it('sair tira o servidor da lista e avisa', async () => {
    jest.mocked(leaveServer).mockResolvedValue(undefined)
    await render(<SuspendedServerView server={server} />)
    await fireEvent.press(leaveButton()!)
    expect(leaveServer).toHaveBeenCalledWith('s1')
    expect(useServersStore.getState().servers).toEqual([])
    expect(showToast).toHaveBeenCalledWith('Você saiu de Clube.')
  })

  it('não deu para sair: avisa e deixa tentar de novo', async () => {
    jest.mocked(leaveServer).mockRejectedValue('rede')
    await render(<SuspendedServerView server={server} />)
    await fireEvent.press(leaveButton()!)
    expect(showToast).toHaveBeenCalledWith('Não foi possível sair do servidor.', 'error')
    expect(useServersStore.getState().servers).toHaveLength(1)
    expect(leaveButton()).toBeEnabled()
  })
})
