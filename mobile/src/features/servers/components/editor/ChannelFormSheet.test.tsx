import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { useToastStore } from '../../../../shared/store/toastStore'
import { createChannel, listChannels, updateChannel } from '../../api/channels'
import { Perm } from '../../lib/permissions'
import { useServerRolesStore } from '../../store/serverRolesStore'
import { useServersStore } from '../../store/serversStore'
import { ChannelFormSheet } from './ChannelFormSheet'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../api/channels', () => ({
  createChannel: jest.fn().mockResolvedValue({}),
  updateChannel: jest.fn().mockResolvedValue({}),
  listChannels: jest.fn().mockResolvedValue([]),
  getChannelLayout: jest.fn().mockResolvedValue({ categories: [], channels: [] })
}))

const everyone = { id: 'e', position: 0, permissions: Perm.VIEW_CHANNEL, is_default: true }
const mod = { id: 'r1', name: 'Moderação', position: 1, permissions: 0, is_default: false }
const geral = { id: 'c1', server_id: 's1', name: 'geral', type: 'text' as const, slowmode_seconds: 0, disappearing_seconds: null, allow_view_once: true, created_by: 'x', created_at: '', updated_at: '' }

beforeEach(() => {
  jest.clearAllMocks()
  useToastStore.setState({ current: null })
  useServersStore.setState({ servers: [{ id: 's1', name: 'Sala', owner_id: 'x' }], layoutByServer: { s1: { categories: [{ id: 'k1', name: 'Jogos', position: 0 }], channels: [] } } })
  useServerRolesStore.setState({ byServer: { s1: [everyone, mod] } })
})

describe('ChannelFormSheet', () => {
  it('criar: nome vira slug (voz mantém maiúsculas); na categoria e privado para um cargo', async () => {
    const onClose = jest.fn()
    await render(<ChannelFormSheet serverId="s1" editing={null} onClose={onClose} />)
    expect(screen.getByText('Criar canal em Sala')).toBeOnTheScreen()
    expect(screen.getByLabelText('Nome do canal').props.autoCapitalize).toBe('none')
    await fireEvent.changeText(screen.getByLabelText('Nome do canal'), ' Bate Papo ')
    await fireEvent.press(screen.getByRole('radio', { name: 'Voz' }))
    expect(screen.getByLabelText('Nome do canal').props.autoCapitalize).toBe('sentences')
    await fireEvent.press(screen.getByRole('radio', { name: 'Jogos' }))
    await fireEvent(screen.getByLabelText('Canal privado'), 'valueChange', true)
    expect(screen.getByText('Só os cargos escolhidos (e você) veem e entram neste canal.')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Moderação' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Criar canal' }))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(createChannel).toHaveBeenCalledWith('s1', 'Bate-Papo', 'voice', { private: true, roleIds: ['r1'], categoryId: 'k1' })
    expect(useToastStore.getState().current?.text).toBe('Canal de voz Bate-Papo criado!')
    expect(listChannels).toHaveBeenCalledWith('s1')
  })

  it('editar canal de voz: mantém maiúsculas e habilita capitalização no teclado', async () => {
    await render(<ChannelFormSheet serverId="s1" editing={{ ...geral, type: 'voice', name: 'Call' }} onClose={jest.fn()} />)
    const input = screen.getByLabelText('Nome do canal')
    expect(input.props.autoCapitalize).toBe('sentences')
    await fireEvent.changeText(input, ' Resenha VIP ')
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(updateChannel).toHaveBeenCalledWith('s1', 'c1', expect.objectContaining({ name: 'Resenha-VIP' })))
  })

  it('editar: modo lento, temporárias e visualização única', async () => {
    await render(<ChannelFormSheet serverId="s1" editing={geral} onClose={jest.fn()} />)
    expect(screen.getByText('Editar canal em Sala')).toBeOnTheScreen()
    expect(screen.queryByText('Tipo do canal')).toBeNull()
    await fireEvent.press(screen.getByRole('radio', { name: '30 s' }))
    await fireEvent.press(screen.getByRole('radio', { name: '7 dias' }))
    await fireEvent(screen.getByLabelText('Visualização única'), 'valueChange', false)
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(updateChannel).toHaveBeenCalledWith('s1', 'c1', { name: 'geral', slowmode_seconds: 30, disappearing_seconds: 604800, allow_view_once: false, age_restricted: false }))
    expect(useToastStore.getState().current?.text).toBe('Canal atualizado!')
  })

  it('limite de pessoas: só no canal de voz', async () => {
    await render(<ChannelFormSheet serverId="s1" editing={{ ...geral, type: 'voice', user_limit: 5 }} onClose={jest.fn()} />)
    expect(screen.getByLabelText('Limite de pessoas').props.value).toBe('5')
    await fireEvent.changeText(screen.getByLabelText('Limite de pessoas'), '12')
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(updateChannel).toHaveBeenCalledWith('s1', 'c1', expect.objectContaining({ user_limit: 12 })))
  })

  it('canal 18+: marcar ao criar e desmarcar ao editar', async () => {
    const { unmount } = await render(<ChannelFormSheet serverId="s1" editing={null} onClose={jest.fn()} />)
    await fireEvent.changeText(screen.getByLabelText('Nome do canal'), 'noite')
    await fireEvent(screen.getByLabelText('Canal 18+'), 'valueChange', true)
    await fireEvent.press(screen.getByRole('button', { name: 'Criar canal' }))
    await waitFor(() => expect(createChannel).toHaveBeenCalledWith('s1', 'noite', 'text', expect.objectContaining({ ageRestricted: true })))
    await unmount()
    await render(<ChannelFormSheet serverId="s1" editing={{ ...geral, age_restricted: true }} onClose={jest.fn()} />)
    await fireEvent(screen.getByLabelText('Canal 18+'), 'valueChange', false)
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }))
    await waitFor(() => expect(updateChannel).toHaveBeenCalledWith('s1', 'c1', expect.objectContaining({ age_restricted: false })))
  })

  it('erro ao salvar avisa e não fecha', async () => {
    jest.mocked(createChannel).mockRejectedValueOnce(Object.assign(new Error('x'), { code: 'missing_permission' }))
    const onClose = jest.fn()
    await render(<ChannelFormSheet serverId="s1" editing={null} onClose={onClose} />)
    await fireEvent.changeText(screen.getByLabelText('Nome do canal'), 'novo')
    await fireEvent.press(screen.getByRole('button', { name: 'Criar canal' }))
    await waitFor(() => expect(useToastStore.getState().current?.text).toBe('Você não tem permissão para isso.'))
    expect(onClose).not.toHaveBeenCalled()
  })
})
