import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { useAuthStore } from '../../../auth/store/authStore'
import { useNotifySettingsStore } from '../../../notifications/store/notifySettingsStore'
import { useToastStore } from '../../../../shared/store/toastStore'
import { deleteCategory } from '../../api/categories'
import { deleteChannel } from '../../api/channels'
import { useChannelEditorStore } from '../../store/channelEditorStore'
import { useServerMembersStore } from '../../store/serverMembersStore'
import { useServerRolesStore } from '../../store/serverRolesStore'
import { useServersStore } from '../../store/serversStore'
import { ChannelEditorHost } from './ChannelEditorHost'

const mockPush = jest.fn()
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../api/members', () => ({ getServerDetail: jest.fn(() => new Promise(() => {})) }))
jest.mock('../../api/roles', () => ({ listServerRoles: jest.fn(() => new Promise(() => {})) }))
jest.mock('../../api/categories', () => ({ deleteCategory: jest.fn().mockResolvedValue(undefined) }))
jest.mock('../../api/channels', () => ({ deleteChannel: jest.fn().mockResolvedValue(undefined), listChannels: jest.fn().mockResolvedValue([]), getChannelLayout: jest.fn().mockResolvedValue(null) }))

const geral = { id: 'c1', server_id: 's1', name: 'geral', type: 'text' as const, created_by: 'x', created_at: '', updated_at: '' }
const asUser = (id: string) => {
  useAuthStore.setState({ user: { id } as never })
  useServerMembersStore.setState({ byServer: { s1: [{ user_id: id }] } })
}

beforeEach(() => {
  jest.clearAllMocks()
  useToastStore.setState({ current: null })
  useNotifySettingsStore.getState().reset()
  useServersStore.setState({ servers: [{ id: 's1', name: 'Sala', owner_id: 'dono' }], channelsByServer: { s1: [geral] } })
  useServerRolesStore.setState({ byServer: { s1: [{ id: 'e', position: 0, permissions: 1, is_default: true }] } })
})

describe('ChannelEditorHost', () => {
  it('membro comum: o menu do canal só tem Notificações', async () => {
    asUser('ana')
    useChannelEditorStore.getState().open({ kind: 'channel-menu', serverId: 's1', channel: geral })
    await render(<ChannelEditorHost />)
    expect(screen.queryByRole('menuitem', { name: 'Editar canal' })).toBeNull()
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Notificações do canal' }))
    expect(useNotifySettingsStore.getState().modal).toEqual({ serverId: 's1', channelId: 'c1', name: 'geral' })
  })

  it('dono: Deletar canal confirma e apaga', async () => {
    asUser('dono')
    useChannelEditorStore.getState().open({ kind: 'channel-menu', serverId: 's1', channel: geral })
    await render(<ChannelEditorHost />)
    expect(screen.getByRole('menuitem', { name: 'Editar canal' })).toBeOnTheScreen()
    expect(screen.getByRole('menuitem', { name: 'Permissões' })).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Deletar canal' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Deletar canal' }))
    await waitFor(() => expect(deleteChannel).toHaveBeenCalledWith('s1', 'c1'))
    expect(useToastStore.getState().current?.text).toBe('Canal deletado!')
  })

  it.each([
    ['notices', 'avisos', /para de dar boas-vindas/],
    ['maestro', 'musica', /o Maestro passa a responder no canal/]
  ] as const)('canal de sistema %s: não se edita; apagar diz o que muda no servidor', async (system_kind, name, loss) => {
    asUser('dono')
    const channel = { ...geral, id: name, name, is_system: true, system_kind }
    useChannelEditorStore.getState().open({ kind: 'channel-menu', serverId: 's1', channel })
    await render(<ChannelEditorHost />)
    expect(screen.queryByRole('menuitem', { name: 'Editar canal' })).toBeNull()
    expect(screen.queryByRole('menuitem', { name: 'Permissões' })).toBeNull()
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Deletar canal' }))
    expect(screen.getByText(loss)).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Deletar canal' }))
    await waitFor(() => expect(deleteChannel).toHaveBeenCalledWith('s1', name))
  })

  it('membro comum não apaga o #avisos', async () => {
    asUser('ana')
    useChannelEditorStore.getState().open({ kind: 'channel-menu', serverId: 's1', channel: { ...geral, is_system: true, system_kind: 'notices' } })
    await render(<ChannelEditorHost />)
    expect(screen.queryByRole('menuitem', { name: 'Deletar canal' })).toBeNull()
  })

  it('canal de alerta não se edita nem apaga', async () => {
    asUser('dono')
    useChannelEditorStore.getState().open({ kind: 'channel-menu', serverId: 's1', channel: { ...geral, is_system: true, system_kind: 'alert_infra' } })
    await render(<ChannelEditorHost />)
    expect(screen.queryByRole('menuitem', { name: 'Editar canal' })).toBeNull()
    expect(screen.queryByRole('menuitem', { name: 'Deletar canal' })).toBeNull()
  })

  it('menu da categoria: Excluir categoria confirma e apaga; Criar canal abre o formulário', async () => {
    asUser('dono')
    const category = { id: 'k1', name: 'Jogos', position: 0 }
    useChannelEditorStore.getState().open({ kind: 'category-menu', serverId: 's1', category })
    await render(<ChannelEditorHost />)
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Criar canal' }))
    expect(useChannelEditorStore.getState().dialog).toEqual({ kind: 'create-channel', serverId: 's1', categoryId: 'k1' })
    useChannelEditorStore.getState().open({ kind: 'delete-category', serverId: 's1', category })
    await fireEvent.press(await screen.findByRole('button', { name: 'Excluir categoria' }))
    await waitFor(() => expect(deleteCategory).toHaveBeenCalledWith('s1', 'k1'))
  })

  it('Permissões abre a tela do canal', async () => {
    asUser('dono')
    useChannelEditorStore.getState().open({ kind: 'channel-menu', serverId: 's1', channel: geral })
    await render(<ChannelEditorHost />)
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Permissões' }))
    expect(mockPush).toHaveBeenCalledWith('/servidor/s1/permissoes/canal/c1')
  })

  it('fórum: sem # no nome, com as notificações, e apagar avisa que os posts vão junto', async () => {
    asUser('dono')
    const forum = { ...geral, id: 'f1', name: 'ideias', type: 'forum' as const }
    useServersStore.setState({ channelsByServer: { s1: [forum] } })
    useChannelEditorStore.getState().open({ kind: 'channel-menu', serverId: 's1', channel: forum })
    await render(<ChannelEditorHost />)
    expect(screen.getByText('ideias')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Notificações do canal' }))
    expect(useNotifySettingsStore.getState().modal).toEqual({ serverId: 's1', channelId: 'f1', name: 'ideias', kind: 'forum' })
    await act(async () => useChannelEditorStore.getState().open({ kind: 'delete-channel', serverId: 's1', channel: forum }))
    expect(screen.getByText(/apagará todos os posts do fórum/)).toBeOnTheScreen()
  })
})
