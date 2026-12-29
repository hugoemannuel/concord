import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { ApiError } from '../../../../../shared/api/client'
import { showToast } from '../../../../../shared/store/toastStore'
import * as api from '../../../api/admin'
import { UserActions } from '../UserActions'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../../../../shared/store/toastStore', () => ({ showToast: jest.fn() }))
jest.mock('../../../../auth/lib/secureTokens')
jest.mock('../../../api/admin')

const user = (over: Partial<api.UserDetail> = {}): api.UserDetail => ({
  id: 'u2',
  username: 'bia',
  display_name: 'Bia',
  avatar_url: '',
  email: 'bia@exemplo.com',
  email_verified_at: '2026-01-03T12:00:00Z',
  created_at: '2026-01-02T12:00:00Z',
  suspended_at: null,
  removed: false,
  is_bot: false,
  team: false,
  founder: false,
  online: true,
  servers: [],
  servers_total: 0,
  badges: [],
  last_device: null,
  profile: { has_avatar: true, has_banner: false, bio: 'spam aqui', status_text: '', typing_phrase: '' },
  ...over
})

const onEditDone = jest.fn()
const button = (name: string) => screen.getByRole('button', { name })
const flip = (label: string, value: boolean) => fireEvent(screen.getByLabelText(label), 'valueChange', value)

async function open(name: string, over?: Partial<api.UserDetail>): Promise<void> {
  await render(<UserActions user={user(over)} myId="u1" busy={false} onDone={jest.fn()} onEditDone={onEditDone} />)
  await fireEvent.press(button(name))
}

beforeEach(() => jest.clearAllMocks())

describe('editar a conta', () => {
  it('troca o @ de um caractere, com o motivo, e fecha a folha', async () => {
    jest.mocked(api.changeUserUsername).mockResolvedValue({ changed: true })
    await open('Alterar @')
    expect(screen.getByText('Conta: Bia (@bia)')).toBeOnTheScreen()
    expect(screen.getByLabelText('Novo nome de usuário')).toHaveDisplayValue('bia')
    await fireEvent.changeText(screen.getByLabelText('Novo nome de usuário'), ' ')
    await fireEvent.press(button('Salvar @'))
    expect(screen.getByText('Informe o nome de usuário.')).toBeOnTheScreen()
    expect(api.changeUserUsername).not.toHaveBeenCalled()

    await fireEvent.changeText(screen.getByLabelText('Novo nome de usuário'), 'b')
    expect(screen.queryByText('Informe o nome de usuário.')).toBeNull()
    await fireEvent.changeText(screen.getByLabelText('Motivo (opcional)'), ' pedido ')
    await fireEvent.press(button('Salvar @'))
    expect(api.changeUserUsername).toHaveBeenCalledWith('u2', { username: 'b', motivo: 'pedido' })
    await waitFor(() => expect(screen.queryByText('Alterar nome de usuário')).toBeNull())
    expect(showToast).toHaveBeenCalledWith('Nome de usuário atualizado.')
    expect(onEditDone).toHaveBeenCalledWith({ username: 'b' })
  })

  it('o servidor recusou: a folha fica aberta com o motivo dele e o que foi escrito', async () => {
    jest.mocked(api.changeUserDisplayName).mockRejectedValue(new ApiError(409, 'x', undefined, { error: 'Nome não permitido.' }))
    await open('Alterar nome', { team: true })
    expect(screen.getByText('Esta conta é do time.')).toBeOnTheScreen()
    await fireEvent.changeText(screen.getByLabelText('Novo nome de exibição'), 'Beatriz')
    await fireEvent.press(button('Salvar nome'))
    expect(await screen.findByText('Nome não permitido.')).toBeOnTheScreen()
    expect(screen.getByLabelText('Novo nome de exibição')).toHaveDisplayValue('Beatriz')
    expect(onEditDone).not.toHaveBeenCalled()
  })

  it('e-mail: vai como verificado se ninguém mexer, e só encerra as sessões se marcar', async () => {
    jest.mocked(api.changeUserEmail).mockResolvedValue({ changed: true })
    await open('Alterar e-mail')
    await fireEvent.press(button('Salvar e-mail'))
    expect(screen.getByText('Informe um e-mail válido.')).toBeOnTheScreen()
    await fireEvent.changeText(screen.getByLabelText('Novo e-mail'), 'nova@exemplo.com')
    await fireEvent.press(button('Salvar e-mail'))
    expect(api.changeUserEmail).toHaveBeenCalledWith('u2', { email: 'nova@exemplo.com', verificado: true, encerrar_sessoes: false })
    await waitFor(() => expect(onEditDone).toHaveBeenCalledWith({ verified: true }))

    await fireEvent.press(button('Alterar e-mail'))
    await fireEvent.changeText(screen.getByLabelText('Novo e-mail'), 'outra@exemplo.com')
    await flip('Marcar e-mail como verificado', false)
    await flip('Encerrar todas as sessões da conta', true)
    await fireEvent.press(button('Salvar e-mail'))
    expect(api.changeUserEmail).toHaveBeenLastCalledWith('u2', { email: 'outra@exemplo.com', verificado: false, encerrar_sessoes: true })
  })

  it('dois toques seguidos mandam uma vez só, e a folha não fecha enquanto envia', async () => {
    let finish: (r: api.ActionResult) => void = () => undefined
    jest.mocked(api.changeUserUsername).mockReturnValue(new Promise((resolve) => (finish = resolve)))
    await open('Alterar @')
    const save = button('Salvar @')
    await act(async () => {
      fireEvent.press(save)
      fireEvent.press(save)
    })
    expect(api.changeUserUsername).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('button', { name: 'Fechar' })).toBeNull()
    expect(button('Cancelar')).toBeDisabled()
    await act(async () => finish({ changed: false }))
    expect(showToast).toHaveBeenCalledWith('Nada mudou: a conta já estava assim.')
    expect(onEditDone).toHaveBeenCalledWith({})
  })
})

describe('limpar o perfil', () => {
  it('nada vem marcado, o vazio não marca e só vai o que foi escolhido', async () => {
    jest.mocked(api.cleanUserProfile).mockResolvedValue({ changed: true })
    await open('Limpar perfil')
    expect(screen.getByText('spam aqui')).toBeOnTheScreen()
    expect(screen.getByLabelText('Banner')).toBeDisabled()
    expect(button('Limpar selecionados')).toBeDisabled()
    await flip('Bio', true)
    await flip('Avatar', true)
    await fireEvent.press(button('Limpar selecionados'))
    expect(api.cleanUserProfile).toHaveBeenCalledWith('u2', { itens: ['avatar', 'bio'] })
    await waitFor(() => expect(onEditDone).toHaveBeenCalledWith({ avatar_url: '' }))
  })

  it('perfil todo vazio: não há o que enviar', async () => {
    await open('Limpar perfil', { profile: { has_avatar: false, has_banner: false, bio: '', status_text: ' ', typing_phrase: '' } })
    expect(screen.getByText('Nenhum item preenchido para limpar.')).toBeOnTheScreen()
    expect(button('Limpar selecionados')).toBeDisabled()
  })
})

describe('o que aparece', () => {
  it('conta do time não troca de e-mail; a minha não limpa o perfil; bot não tem edição', async () => {
    const view = await render(<UserActions user={user({ team: true })} myId="u1" busy={false} onDone={jest.fn()} onEditDone={onEditDone} />)
    expect(screen.queryByRole('button', { name: 'Alterar e-mail' })).toBeNull()
    await view.rerender(<UserActions user={user({ founder: true })} myId="u2" busy={false} onDone={jest.fn()} onEditDone={onEditDone} />)
    expect(button('Alterar @')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Limpar perfil' })).toBeNull()
    expect(screen.queryByText('Nada a fazer na sua própria conta.')).toBeNull()
    await view.rerender(<UserActions user={user({ is_bot: true })} myId="u1" busy={false} onDone={jest.fn()} onEditDone={onEditDone} />)
    expect(screen.getByText('Conta de bot: o painel não age sobre ela.')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Alterar @' })).toBeNull()
  })
})
