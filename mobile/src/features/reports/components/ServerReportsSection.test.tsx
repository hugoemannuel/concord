import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { openReportedMessage } from '../lib/openReportedMessage'
import { useServerReportsStore } from '../store/serverReportsStore'
import { ServerReportsSection } from './ServerReportsSection'

const mockLoad = jest.fn()
const mockResolve = jest.fn()

jest.mock('../api/reports', () => ({}))
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }))
jest.mock('../lib/openReportedMessage', () => ({ openReportedMessage: jest.fn().mockResolvedValue(undefined) }))
jest.mock('../../chat/api/messageActions', () => ({ deleteMessage: jest.fn() }))
jest.mock('../../../shared/store/toastStore', () => ({ showToast: jest.fn() }))

const openReport = {
  id: 'r1',
  target_type: 'message' as const,
  destination: 'server' as const,
  status: 'open' as const,
  category: 'harassment',
  details: 'Ofensa',
  reporter_id: 'u1',
  reporter_name: 'Ana',
  channel_id: 'c1',
  message_id: 'm1',
  evidence_snapshot: {
    message: {
      content: 'Msg ruim',
      author_id: 'u2',
      author_name: 'Bia',
      author_username: 'bia',
      channel_name: 'geral',
      created_at: '2026-12-14T12:00:00Z'
    }
  },
  resolution_note: '',
  created_at: '2026-12-14T12:00:00Z'
}

describe('ServerReportsSection', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockLoad.mockResolvedValue(undefined)
    mockResolve.mockResolvedValue(openReport)
    useServerReportsStore.setState({
      byServer: { s1: [openReport] },
      openCount: { s1: 1 },
      activeFilter: { s1: { status: 'open' } },
      load: mockLoad,
      resolve: mockResolve
    })
  })

  it('abre a mensagem denunciada; denúncia de perfil não tem esse botão', async () => {
    await render(<ServerReportsSection serverId="s1" />)
    await fireEvent.press(screen.getByRole('button', { name: 'Ir para mensagem' }))
    expect(openReportedMessage).toHaveBeenCalledWith(openReport, 's1', expect.any(Function))
    await act(async () => useServerReportsStore.setState({ byServer: { s1: [{ ...openReport, channel_id: undefined }] } }))
    expect(screen.queryByRole('button', { name: 'Ir para mensagem' })).toBeNull()
  })

  it('carrega denúncias em aberto, permite filtrar e exibe estado vazio', async () => {
    await render(<ServerReportsSection serverId="s1" />)
    expect(mockLoad).toHaveBeenCalledWith('s1', { status: 'open' })
    expect(screen.getByText('Msg ruim')).toBeOnTheScreen()

    await act(async () => {
      useServerReportsStore.setState({ byServer: { s1: [] } })
    })
    await fireEvent.press(screen.getByRole('button', { name: 'Resolvidas' }))
    await waitFor(() => expect(mockLoad).toHaveBeenCalledWith('s1', { status: 'resolved' }))
    expect(await screen.findByText('Nenhuma denúncia encontrada.')).toBeOnTheScreen()
  })

  it('mostra erro e permite tentar de novo quando falha', async () => {
    mockLoad.mockRejectedValueOnce(new Error('offline'))
    await render(<ServerReportsSection serverId="s1" />)
    expect(await screen.findByText('Não foi possível carregar as denúncias.')).toBeOnTheScreen()
    mockLoad.mockResolvedValueOnce(undefined)
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }))
    await waitFor(() => expect(mockLoad).toHaveBeenCalledTimes(2))
  })
})
