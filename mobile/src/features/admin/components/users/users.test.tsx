import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { ApiError } from '../../../../shared/api/client'
import { showToast } from '../../../../shared/store/toastStore'
import { useAuthStore, type User } from '../../../auth/store/authStore'
import * as api from '../../api/admin'
import { useAccountChangesStore } from '../../store/accountChangesStore'
import { AccountDetail } from './AccountDetail'
import { UsersTab } from './UsersTab'

const mockPush = jest.fn()
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../../../shared/store/toastStore', () => ({ showToast: jest.fn() }))
jest.mock('../../../auth/lib/secureTokens')
jest.mock('../../api/admin')

const row: api.UserRow = { id: 'u2', username: 'bia', display_name: 'Bia', avatar_url: '', created_at: '2026-01-02T12:00:00Z', verified: true, suspended: false, is_bot: false, team: false }
const detail = {
  ...row,
  email: 'bia@exemplo.com',
  email_verified_at: '2026-01-03T12:00:00Z',
  suspended_at: null,
  removed: false,
  founder: false,
  online: true,
  servers: [{ id: 's1', name: 'Clube', owner: true }],
  servers_total: 3,
  badges: [],
  last_device: null
} as api.UserDetail

const button = (name: string) => screen.getByRole('button', { name })

beforeEach(() => {
  jest.clearAllMocks()
  useAuthStore.setState({ user: { id: 'u1' } as User })
  useAccountChangesStore.setState({ last: null })
  jest.mocked(api.searchUsers).mockResolvedValue({ users: [row], has_more: false })
  jest.mocked(api.fetchUser).mockResolvedValue(detail)
})

describe('UsersTab', () => {
  it('lista as contas, abre o detalhe e acompanha a ação feita lá sem buscar de novo', async () => {
    await render(<UsersTab />)
    await fireEvent.press(await screen.findByRole('button', { name: 'Bia' }))
    expect(mockPush).toHaveBeenCalledWith('/admin/conta/u2')
    expect(screen.queryByText('Suspensa')).toBeNull()
    await act(async () => useAccountChangesStore.getState().report('u2', 'suspender'))
    expect(screen.getByText('Suspensa')).toBeOnTheScreen()
    await act(async () => useAccountChangesStore.getState().reportEdit('u2', { display_name: 'Beatriz' }))
    expect(screen.getByRole('button', { name: 'Beatriz' })).toBeOnTheScreen()
    expect(api.searchUsers).toHaveBeenCalledTimes(1)
  })

  it('nada encontrado e sem rede são recados diferentes', async () => {
    jest.mocked(api.searchUsers).mockRejectedValueOnce(new Error('rede')).mockResolvedValueOnce({ users: [], has_more: false })
    await render(<UsersTab />)
    await fireEvent.press(await screen.findByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByText('Nenhuma conta encontrada.')).toBeOnTheScreen()
  })
})

describe('AccountDetail', () => {
  it('suspender pede confirmação com o nome da pessoa e leva o motivo', async () => {
    jest.mocked(api.runUserAction).mockResolvedValue({ changed: true })
    await render(<AccountDetail id="u2" />)
    await fireEvent.press(await screen.findByRole('button', { name: 'Suspender' }))
    expect(screen.getByText('Suspender a conta?')).toBeOnTheScreen()
    expect(screen.getByText('Conta: Bia (@bia)')).toBeOnTheScreen()
    expect(api.runUserAction).not.toHaveBeenCalled()

    await fireEvent.changeText(screen.getByLabelText('Motivo (fica só na auditoria)'), 'spam')
    await fireEvent.press(screen.getAllByRole('button', { name: 'Suspender' })[1])
    expect(api.runUserAction).toHaveBeenCalledWith('suspender', 'u2', 'spam')
    await waitFor(() => expect(screen.queryByText('Suspender a conta?')).toBeNull())
    expect(showToast).toHaveBeenCalledWith('Conta suspensa.')
    expect(useAccountChangesStore.getState().last).toEqual({ id: 'u2', kind: 'suspender' })
    expect(api.fetchUser).toHaveBeenCalledTimes(2)
  })

  it('o servidor recusou: a folha fica aberta com o motivo dele', async () => {
    jest.mocked(api.runUserAction).mockRejectedValue(new ApiError(409, 'x', undefined, { error: 'Conta do time.' }))
    await render(<AccountDetail id="u2" />)
    await fireEvent.press(await screen.findByRole('button', { name: 'Dar Fundador' }))
    await fireEvent.press(screen.getAllByRole('button', { name: 'Dar Fundador' })[1])
    expect(await screen.findByText('Conta do time.')).toBeOnTheScreen()
    expect(screen.getByText('Dar o Fundador?')).toBeOnTheScreen()
  })

  it('mostra os textos do perfil e, depois de editar, busca de novo e avisa a lista', async () => {
    jest.mocked(api.fetchUser).mockResolvedValue({ ...detail, profile: { has_avatar: false, has_banner: false, bio: 'oi, sou a Bia', status_text: '', typing_phrase: '' } })
    jest.mocked(api.changeUserUsername).mockResolvedValue({ changed: true })
    await render(<AccountDetail id="u2" />)
    expect(await screen.findByText('oi, sou a Bia')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Alterar @' }))
    await fireEvent.changeText(screen.getByLabelText('Novo nome de usuário'), 'beatriz')
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar @' }))
    await waitFor(() => expect(useAccountChangesStore.getState().last).toEqual({ id: 'u2', patch: { username: 'beatriz' } }))
    expect(api.fetchUser).toHaveBeenCalledTimes(2)
  })

  it('mostra os servidores com o "e mais" e abre o escolhido', async () => {
    await render(<AccountDetail id="u2" />)
    await fireEvent.press(await screen.findByRole('button', { name: 'Clube' }))
    expect(mockPush).toHaveBeenCalledWith('/admin/servidor/s1')
    expect(screen.getByText('e mais 2')).toBeOnTheScreen()
  })

  it('conta que não existe não oferece tentar de novo', async () => {
    jest.mocked(api.fetchUser).mockRejectedValue(new ApiError(404, 'x'))
    await render(<AccountDetail id="u9" />)
    expect(await screen.findByText('Conta não encontrada.')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Tentar de novo' })).toBeNull()
  })
})
