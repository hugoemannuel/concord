import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { useAuthStore } from '../../../auth/store/authStore'
import { useUnreadStore } from '../../../chat/store/unreadStore'
import { useNotifySettingsStore } from '../../../notifications/store/notifySettingsStore'
import { useToastStore } from '../../../../shared/store/toastStore'
import { deleteCategory, syncChannelWithCategory } from '../../api/categories'
import { deleteChannel } from '../../api/channels'
import { getInviteCode, setPrimaryChannel } from '../../api/servers'
import { Perm } from '../../lib/permissions'
import { useChannelEditorStore } from '../../store/channelEditorStore'
import { collapsedCategoriesPref } from '../../store/collapsedCategoriesPref'
import { useServerMembersStore } from '../../store/serverMembersStore'
import { useServerRolesStore } from '../../store/serverRolesStore'
import { useServersStore } from '../../store/serversStore'
import { ChannelEditorHost } from './ChannelEditorHost'

const mockPush = jest.fn()
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../api/members', () => ({ getServerDetail: jest.fn(() => new Promise(() => {})) }))
jest.mock('../../api/roles', () => ({ listServerRoles: jest.fn(() => new Promise(() => {})) }))
jest.mock('../../api/categories', () => ({ deleteCategory: jest.fn().mockResolvedValue(undefined), syncChannelWithCategory: jest.fn().mockResolvedValue(undefined) }))
jest.mock('../../api/servers', () => ({ getInviteCode: jest.fn().mockResolvedValue({ code: 'K7P2QX9M' }), setPrimaryChannel: jest.fn() }))
jest.mock('../../../friends/api/friends', () => ({ listFriends: jest.fn().mockResolvedValue([]), listPending: jest.fn().mockResolvedValue([]), listBlocked: jest.fn().mockResolvedValue([]) }))
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn().mockResolvedValue(true) }))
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
  it('membro sem nada a fazer no canal de voz: segurar não abre folha vazia', async () => {
    asUser('ana')
    const voz = { ...geral, id: 'v1', name: 'sala-1', type: 'voice' as const }
    useChannelEditorStore.getState().open({ kind: 'channel-menu', serverId: 's1', channel: voz })
    await render(<ChannelEditorHost />)
    expect(screen.queryByText('sala-1')).toBeNull()
    expect(useChannelEditorStore.getState().dialog).toBeNull()
  })

  it('com mensagem nova no canal de voz, o menu abre para marcar como lido e fecha depois', async () => {
    asUser('ana')
    useUnreadStore.getState().add('v1', 's1')
    useChannelEditorStore.getState().open({ kind: 'channel-menu', serverId: 's1', channel: { ...geral, id: 'v1', name: 'sala-1', type: 'voice' } })
    await render(<ChannelEditorHost />)
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Marcar como lido' }))
    expect(useUnreadStore.getState().byChannel).toEqual({})
    expect(useChannelEditorStore.getState().dialog).toBeNull()
  })

  it('quem pode convidar abre o convite pelo canal, também no de voz', async () => {
    asUser('ana')
    useServerRolesStore.setState({ byServer: { s1: [{ id: 'e', position: 0, permissions: Perm.VIEW_CHANNEL | Perm.CREATE_INVITE, is_default: true }] } })
    useChannelEditorStore.getState().open({ kind: 'channel-menu', serverId: 's1', channel: { ...geral, type: 'voice' } })
    await render(<ChannelEditorHost />)
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Convidar pessoas' }))
    await waitFor(() => expect(getInviteCode).toHaveBeenCalledWith('s1'))
  })

  it('dono: Definir como principal muda o canal dos avisos; o que já é não oferece', async () => {
    asUser('dono')
    const memes = { ...geral, id: 'c2', name: 'memes' }
    useServersStore.setState({ channelsByServer: { s1: [geral, memes] } })
    jest.mocked(setPrimaryChannel).mockResolvedValue({ id: 's1', name: 'Sala', owner_id: 'dono', primary_channel_id: 'c2' })
    useChannelEditorStore.getState().open({ kind: 'channel-menu', serverId: 's1', channel: memes })
    await render(<ChannelEditorHost />)
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Definir como principal' }))
    await waitFor(() => expect(useToastStore.getState().current?.text).toBe('#memes agora é o canal principal.'))
    await act(async () => useChannelEditorStore.getState().open({ kind: 'channel-menu', serverId: 's1', channel: memes }))
    expect(screen.queryByRole('menuitem', { name: 'Definir como principal' })).toBeNull()
  })

  it('canal que não segue a categoria: avisa e sincroniza', async () => {
    asUser('dono')
    const placement = { channel_id: 'c1', category_id: 'k1', position: 0, synced: false }
    useServersStore.setState({ layoutByServer: { s1: { categories: [{ id: 'k1', name: 'Jogos', position: 0 }], channels: [placement] } } })
    useChannelEditorStore.getState().open({ kind: 'channel-menu', serverId: 's1', channel: geral })
    await render(<ChannelEditorHost />)
    expect(screen.getByText('Permissões próprias: este canal não segue a categoria.')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Sincronizar com a categoria' }))
    await waitFor(() => expect(syncChannelWithCategory).toHaveBeenCalledWith('s1', 'c1'))
    useServersStore.setState({ layoutByServer: {} })
  })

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

  it('menu da categoria de quem só participa: recolher esta ou todas, sem os de gerenciar', async () => {
    asUser('eu')
    const categories = [{ id: 'k1', name: 'Jogos', position: 0 }, { id: 'k2', name: 'Casa', position: 1 }]
    useServersStore.setState({ layoutByServer: { s1: { categories, channels: [] } } })
    useChannelEditorStore.getState().open({ kind: 'category-menu', serverId: 's1', category: categories[0] })
    await render(<ChannelEditorHost />)
    expect(screen.getAllByRole('menuitem').map((i) => i.props.accessibilityLabel)).toEqual(['Recolher categoria', 'Recolher todas as categorias'])
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Recolher todas as categorias' }))
    expect(collapsedCategoriesPref.get('eu', 's1')).toEqual(['k1', 'k2'])
    expect(useChannelEditorStore.getState().dialog).toBeNull()
    await act(async () => useChannelEditorStore.getState().open({ kind: 'category-menu', serverId: 's1', category: categories[0] }))
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Expandir categoria' }))
    expect(collapsedCategoriesPref.get('eu', 's1')).toEqual(['k2'])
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
