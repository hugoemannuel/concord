import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { ApiError } from '../../../../shared/api/client'
import { showToast } from '../../../../shared/store/toastStore'
import * as api from '../../api/admin'
import { ServerActions } from './ServerActions'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../../../shared/store/toastStore', () => ({ showToast: jest.fn() }))
jest.mock('../../../auth/lib/secureTokens')
jest.mock('../../api/admin')

const ana = { id: 'u1', username: 'ana', display_name: 'Ana', avatar_url: '' }
const bia = { id: 'u2', username: 'bia', display_name: 'Bia', avatar_url: '' }
const joined_at = '2026-12-15T12:00:00Z'
const server = (over: Partial<api.ServerDetail> = {}): api.ServerDetail => ({
  id: 's1',
  name: 'Clube',
  icon_url: '',
  owner: ana,
  members: 3,
  level: null,
  created_at: '2026-12-14T12:00:00Z',
  channels: [],
  members_list: [
    { ...ana, joined_at },
    { ...bia, joined_at },
    { id: 'b1', username: 'robo', display_name: 'Robô', avatar_url: '', joined_at, is_bot: true }
  ],
  invites_pending: 0,
  has_invite_link: true,
  profile: { has_icon: true, description: '', has_banner: false, has_strip: false, tag_name: '' },
  ...over
})

const onPatched = jest.fn()
const onDeleted = jest.fn()
const button = (name: string) => screen.getByRole('button', { name })
/** O botão de confirmar da folha, que repete o nome do que a abriu. */
const confirm = (name: string) => screen.getAllByRole('button', { name })[1]

async function open(name: string, over?: Partial<api.ServerDetail>): Promise<void> {
  await render(<ServerActions server={server(over)} busy={false} onPatched={onPatched} onDeleted={onDeleted} />)
  await fireEvent.press(button(name))
}

beforeEach(() => jest.clearAllMocks())

describe('suspender e reativar', () => {
  it('sem motivo não suspende; com ele, manda e atualiza a linha', async () => {
    jest.mocked(api.suspendServer).mockResolvedValue({ changed: true })
    await open('Suspender servidor')
    expect(screen.getByText('Servidor: Clube')).toBeOnTheScreen()
    await fireEvent.press(confirm('Suspender servidor'))
    expect(screen.getByText('Informe o motivo da suspensão.')).toBeOnTheScreen()
    expect(api.suspendServer).not.toHaveBeenCalled()
    await fireEvent.changeText(screen.getByLabelText('Motivo (visível para os membros)'), 'Golpe')
    await fireEvent.press(confirm('Suspender servidor'))
    expect(api.suspendServer).toHaveBeenCalledWith('s1', { motivo: 'Golpe' })
    await waitFor(() => expect(onPatched).toHaveBeenCalledWith({ suspended_at: expect.any(String) }))
    expect(showToast).toHaveBeenCalledWith('Servidor suspenso.')
    expect(screen.queryByText('Suspender servidor?')).toBeNull()
  })

  it('reativar confirma sem pedir motivo', async () => {
    jest.mocked(api.reactivateServer).mockResolvedValue({ changed: true })
    await open('Reativar servidor', { suspended_at: joined_at })
    expect(screen.queryByLabelText('Motivo (opcional)')).toBeNull()
    expect(api.reactivateServer).not.toHaveBeenCalled()
    await fireEvent.press(confirm('Reativar servidor'))
    await waitFor(() => expect(onPatched).toHaveBeenCalledWith({ suspended_at: null }))
  })
})

describe('apagar', () => {
  it('só libera com o nome exato; recusado, a folha fica aberta com o motivo', async () => {
    jest.mocked(api.deleteAdminServer).mockRejectedValueOnce(new ApiError(409, 'x', undefined, { error: 'Há uma chamada aberta.' })).mockResolvedValueOnce({ changed: true })
    await open('Apagar servidor')
    expect(button('Apagar de vez')).toBeDisabled()
    await fireEvent.changeText(screen.getByLabelText('Digite o nome do servidor para confirmar'), 'clube')
    expect(button('Apagar de vez')).toBeDisabled()
    await fireEvent.changeText(screen.getByLabelText('Digite o nome do servidor para confirmar'), 'Clube')
    await fireEvent.press(button('Apagar de vez'))
    expect(await screen.findByText('Há uma chamada aberta.')).toBeOnTheScreen()
    expect(onDeleted).not.toHaveBeenCalled()
    await fireEvent.press(button('Apagar de vez'))
    expect(api.deleteAdminServer).toHaveBeenLastCalledWith('s1', { confirmacao: 'Clube' })
    await waitFor(() => expect(onDeleted).toHaveBeenCalled())
  })
})

describe('transferir a posse', () => {
  it('lista só gente que não é o dono, ninguém vem escolhido, e manda quem foi escolhido', async () => {
    jest.mocked(api.transferAdminServerOwner).mockResolvedValue({ changed: true })
    await open('Transferir posse')
    expect(screen.getAllByRole('radio')).toHaveLength(1)
    expect(confirm('Transferir posse')).toBeDisabled()
    await fireEvent.press(screen.getByRole('radio', { name: 'Bia, @bia' }))
    await fireEvent.press(confirm('Transferir posse'))
    expect(api.transferAdminServerOwner).toHaveBeenCalledWith('s1', { novo_dono_id: 'u2' })
    await waitFor(() => expect(onPatched).toHaveBeenCalledWith({ owner: bia }))
  })

  it('sem outro membro, não dá para enviar', async () => {
    await open('Transferir posse', { members_list: null })
    expect(screen.getByText('Não há outro membro humano disponível para receber a posse.')).toBeOnTheScreen()
    expect(confirm('Transferir posse')).toBeDisabled()
  })
})

describe('renomear, limpar e revogar', () => {
  it('nome vazio não vai; o novo vai com o motivo', async () => {
    jest.mocked(api.renameAdminServer).mockResolvedValue({ changed: false })
    await open('Renomear')
    await fireEvent.changeText(screen.getByLabelText('Novo nome do servidor'), ' ')
    await fireEvent.press(button('Salvar nome'))
    expect(screen.getByText('Informe o novo nome do servidor.')).toBeOnTheScreen()
    await fireEvent.changeText(screen.getByLabelText('Novo nome do servidor'), 'Clube 2')
    await fireEvent.changeText(screen.getByLabelText('Motivo (opcional)'), 'pedido')
    await fireEvent.press(button('Salvar nome'))
    expect(api.renameAdminServer).toHaveBeenCalledWith('s1', { nome: 'Clube 2', motivo: 'pedido' })
    await waitFor(() => expect(onPatched).toHaveBeenCalledWith({}))
    expect(showToast).toHaveBeenCalledWith('Nada mudou: o servidor já estava assim.')
  })

  it('limpar leva só o que foi marcado', async () => {
    jest.mocked(api.cleanAdminServer).mockResolvedValue({ changed: true })
    await open('Limpar perfil')
    expect(button('Limpar selecionados')).toBeDisabled()
    await fireEvent(screen.getByLabelText('Ícone'), 'valueChange', true)
    await fireEvent.press(button('Limpar selecionados'))
    expect(api.cleanAdminServer).toHaveBeenCalledWith('s1', { itens: ['icone'] })
    await waitFor(() => expect(onPatched).toHaveBeenCalledWith({ icon_url: '' }))
  })

  it('revogar confirma antes', async () => {
    jest.mocked(api.revokeAdminServerInvites).mockResolvedValue({ changed: true })
    await open('Revogar convites')
    expect(screen.getByText('Revogar todos os convites?')).toBeOnTheScreen()
    expect(api.revokeAdminServerInvites).not.toHaveBeenCalled()
    await fireEvent.press(confirm('Revogar convites'))
    expect(api.revokeAdminServerInvites).toHaveBeenCalledWith('s1', {})
    await waitFor(() => expect(onPatched).toHaveBeenCalledWith({}))
  })
})

it('servidor oficial: não oferece suspender, transferir nem apagar', async () => {
  await render(<ServerActions server={server({ official: true })} busy={false} onPatched={onPatched} onDeleted={onDeleted} />)
  expect(screen.getByText('Servidor oficial: suspender, transferir posse e apagar ficam desativados.')).toBeOnTheScreen()
  for (const name of ['Suspender servidor', 'Transferir posse', 'Apagar servidor']) expect(screen.queryByRole('button', { name })).toBeNull()
  expect(button('Renomear')).toBeOnTheScreen()
})
