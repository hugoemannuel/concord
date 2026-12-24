import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { useToastStore } from '../../../shared/store/toastStore'
import { checkInviteName, clearInviteName, createInviteLink, deleteInviteLink, getInviteName, listInviteLinks, setInviteName } from '../api/inviteLinks'
import { InvitesSection } from './InvitesSection'
import { ServerNameLink, TimedInviteBox } from './TimedInviteBox'

jest.mock('../api/inviteLinks', () => ({
  getInviteName: jest.fn(),
  checkInviteName: jest.fn(),
  setInviteName: jest.fn(),
  clearInviteName: jest.fn(),
  listInviteLinks: jest.fn(),
  createInviteLink: jest.fn(),
  deleteInviteLink: jest.fn()
}))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))

const link = (over = {}) => ({ id: 'l1', code: 'ABC123', created_by: 'ana', creator_name: 'Ana', max_uses: 10, uses: 3, expires_at: null, created_at: '', ...over })
const flush = (): Promise<void> => act(async () => {})

beforeEach(() => {
  jest.useFakeTimers()
  jest.clearAllMocks()
  useToastStore.setState({ current: null })
  jest.mocked(getInviteName).mockResolvedValue({ name: '', changes_left: 5 })
  jest.mocked(listInviteLinks).mockResolvedValue([])
})
afterEach(() => jest.useRealTimers())

describe('Convites (configurações)', () => {
  it('escolhe o link próprio: confere se está livre e salva', async () => {
    jest.mocked(checkInviteName).mockResolvedValue({ name: 'turma-da-bia', available: true })
    jest.mocked(setInviteName).mockResolvedValue({ name: 'turma-da-bia', changes_left: 4 })
    await render(<InvitesSection serverId="s1" />)
    await flush()
    await fireEvent.changeText(screen.getByLabelText('Nome do link'), 'Turma da Bia')
    await act(async () => jest.advanceTimersByTime(500))
    expect(screen.getByText('Esse nome está livre.')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar link' }))
    await flush()
    expect(setInviteName).toHaveBeenCalledWith('s1', 'turma-da-bia')
    expect(screen.getByRole('button', { name: 'Tirar link próprio' })).toBeOnTheScreen()
  })

  it('trocar ou tirar o link próprio avisa que o antigo para de funcionar', async () => {
    jest.mocked(getInviteName).mockResolvedValue({ name: 'antigo', changes_left: 5 })
    jest.mocked(checkInviteName).mockResolvedValue({ name: 'novo-nome', available: true })
    jest.mocked(clearInviteName).mockResolvedValue({ name: '', changes_left: 4 } as never)
    await render(<InvitesSection serverId="s1" />)
    await flush()
    await fireEvent.changeText(screen.getByLabelText('Nome do link'), 'novo-nome')
    await act(async () => jest.advanceTimersByTime(500))
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar link' }))
    expect(screen.getByText('Trocar o link próprio?')).toBeOnTheScreen()
    expect(setInviteName).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Tirar link próprio' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Tirar link' }))
    await flush()
    expect(clearInviteName).toHaveBeenCalledWith('s1')
  })

  it('revogar um convite pede confirmação e ele some da lista', async () => {
    jest.mocked(listInviteLinks).mockResolvedValue([link()])
    jest.mocked(deleteInviteLink).mockResolvedValue(undefined)
    await render(<InvitesSection serverId="s1" />)
    await flush()
    expect(screen.getByText('Criado por Ana · 3 de 10 usos · Não vence')).toBeOnTheScreen()
    await fireEvent.press(screen.getByLabelText('Revogar o convite ABC123'))
    expect(deleteInviteLink).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByRole('button', { name: 'Revogar convite' }))
    await flush()
    expect(screen.queryByText('ABC123')).toBeNull()
  })

  it('sem rede: diz o que faltou e tenta de novo', async () => {
    jest.mocked(listInviteLinks).mockRejectedValueOnce(new Error('x'))
    await render(<InvitesSection serverId="s1" />)
    await flush()
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }))
    await flush()
    expect(screen.getByText(/Nenhum convite com validade ativo/)).toBeOnTheScreen()
  })
})

describe('link com validade (folha de convidar)', () => {
  it('cria com a validade e os usos escolhidos e mostra o link', async () => {
    jest.mocked(createInviteLink).mockResolvedValue(link({ code: 'NOVO99' }))
    await render(<TimedInviteBox serverId="s1" />)
    await fireEvent.press(screen.getByRole('button', { name: 'Criar link com validade' }))
    await flush()
    await fireEvent.press(screen.getByRole('radio', { name: '7 dias' }))
    await fireEvent.press(screen.getByRole('radio', { name: '10 usos' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Criar link' }))
    await flush()
    expect(createInviteLink).toHaveBeenCalledWith('s1', { expires_in: 604800, max_uses: 10 })
    expect(screen.getByText(/convite\/NOVO99$/)).toBeOnTheScreen()
  })

  it('servidor sem link próprio não mostra nada', async () => {
    await render(<ServerNameLink serverId="s1" />)
    await flush()
    expect(screen.toJSON()).toBeNull()
  })
})
