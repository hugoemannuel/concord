import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { ApiError } from '../../../../shared/api/client'
import * as api from '../../api/admin'
import { useServerChangesStore } from '../../store/serverChangesStore'
import { ServerDetail } from './ServerDetail'
import { ServersTab } from './ServersTab'

const mockPush = jest.fn()
const mockBack = jest.fn()
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush, back: mockBack, canGoBack: () => true }) }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../../../shared/store/toastStore', () => ({ showToast: jest.fn() }))
jest.mock('../../../auth/lib/secureTokens')
jest.mock('../../api/admin')

const ana = { id: 'u1', username: 'ana', display_name: 'Ana', avatar_url: '' }
const server: api.ServerDetail = {
  id: 's1', name: 'Clube', icon_url: '', owner: ana, members: 140, level: null, created_at: '2026-12-14T12:00:00Z',
  channels: [{ id: 'c1', name: 'geral', type: 'text' }],
  members_list: [{ ...ana, id: 'u2', username: 'bia', display_name: 'Bia', joined_at: '2026-12-15T12:00:00Z' }],
  invites_pending: 2, has_invite_link: true
}

beforeEach(() => {
  jest.clearAllMocks()
  useServerChangesStore.setState({ last: null })
})

describe('ServerDetail', () => {
  it('mostra dono, números e membros (dizendo que há mais); tocar abre a conta', async () => {
    jest.mocked(api.fetchServer).mockResolvedValue(server)
    await render(<ServerDetail id="s1" />)
    expect(await screen.findByText('Clube')).toBeOnTheScreen()
    expect(screen.getByText('Sem nível')).toBeOnTheScreen()
    expect(screen.getByText('Mostrando os 1 primeiros.')).toBeOnTheScreen()
    await fireEvent.press(screen.getByText('Bia'))
    expect(mockPush).toHaveBeenLastCalledWith('/admin/conta/u2')
    await fireEvent.press(screen.getByText('Ana (@ana)'))
    expect(mockPush).toHaveBeenLastCalledWith('/admin/conta/u1')
  })

  it('servidor que não existe mais', async () => {
    jest.mocked(api.fetchServer).mockRejectedValue(new ApiError(404, 'x'))
    await render(<ServerDetail id="s1" />)
    expect(await screen.findByText('Servidor não encontrado.')).toBeOnTheScreen()
  })

  it('suspenso: selo, desde quando, o motivo, os links e os textos do cartão', async () => {
    jest.mocked(api.fetchServer).mockResolvedValue({
      ...server, suspended_at: '2026-12-28T12:00:00Z', suspended_reason: 'Golpe', active_invite_links: 3, has_invite_name: true,
      profile: { has_icon: false, description: 'Só amigos', has_banner: false, has_strip: false, tag_name: '' }
    })
    await render(<ServerDetail id="s1" />)
    expect(await screen.findByText('Suspenso')).toBeOnTheScreen()
    for (const text of ['Suspenso em 28/12/2026', 'Golpe', '3 (com link próprio)', 'Só amigos']) expect(screen.getByText(text)).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Reativar servidor' })).toBeOnTheScreen()
  })

  it('renomeou: busca de novo e a lista acompanha', async () => {
    jest.mocked(api.fetchServer).mockResolvedValue(server)
    jest.mocked(api.renameAdminServer).mockResolvedValue({ changed: true })
    await render(<ServerDetail id="s1" />)
    await fireEvent.press(await screen.findByRole('button', { name: 'Renomear' }))
    await fireEvent.changeText(screen.getByLabelText('Novo nome do servidor'), 'Clube Novo')
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar nome' }))
    await waitFor(() => expect(useServerChangesStore.getState().last).toEqual({ id: 's1', patch: { name: 'Clube Novo' } }))
    expect(api.fetchServer).toHaveBeenCalledTimes(2)
  })

  it('apagou: avisa a lista e volta', async () => {
    jest.mocked(api.fetchServer).mockResolvedValue(server)
    jest.mocked(api.deleteAdminServer).mockResolvedValue({ changed: true })
    await render(<ServerDetail id="s1" />)
    await fireEvent.press(await screen.findByRole('button', { name: 'Apagar servidor' }))
    await fireEvent.changeText(screen.getByLabelText('Digite o nome do servidor para confirmar'), 'Clube')
    await fireEvent.press(screen.getByRole('button', { name: 'Apagar de vez' }))
    await waitFor(() => expect(mockBack).toHaveBeenCalled())
    expect(useServerChangesStore.getState().last).toEqual({ id: 's1', patch: null })
    expect(api.fetchServer).toHaveBeenCalledTimes(1)
  })
})

describe('ServersTab', () => {
  it('a linha acompanha o que foi feito no detalhe, sem buscar de novo; apagado, some', async () => {
    jest.mocked(api.searchServers).mockResolvedValue({ servers: [server, { ...server, id: 's2', name: 'Outro', official: true }], has_more: false })
    await render(<ServersTab />)
    expect(await screen.findByText('Oficial')).toBeOnTheScreen()
    await act(async () => useServerChangesStore.getState().report('s1', { name: 'Clube Novo', suspended_at: '2026-12-28T12:00:00Z' }))
    expect(screen.getByText('Clube Novo')).toBeOnTheScreen()
    expect(screen.getByText('Suspenso')).toBeOnTheScreen()
    await act(async () => useServerChangesStore.getState().report('s1', null))
    expect(screen.queryByText('Clube Novo')).toBeNull()
    expect(screen.getByText('Outro')).toBeOnTheScreen()
    expect(api.searchServers).toHaveBeenCalledTimes(1)
  })
})
