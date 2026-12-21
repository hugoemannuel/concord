import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import type { WsEvent } from '../../../shared/api/ws'
import { useActiveRoomStore } from '../../chat/store/activeRoomStore'
import { useUnreadStore } from '../../chat/store/unreadStore'
import { useAuthStore } from '../../auth/store/authStore'
import { useNotifySettingsStore } from '../../notifications/store/notifySettingsStore'
import { Perm } from '../../servers/lib/permissions'
import { useMyRolesStore } from '../../servers/store/myRolesStore'
import { useServerRolesStore } from '../../servers/store/serverRolesStore'
import { useServersStore } from '../../servers/store/serversStore'
import { getForumSettings, listPosts, type ForumSettings } from '../api/forum'
import { postFixture as post } from '../lib/postFixture'
import { ForumScreen } from './ForumScreen'

const mockListeners = new Set<(e: WsEvent) => void>()
jest.mock('../../../shared/api/ws', () => ({
  onWsEvent: (l: (e: WsEvent) => void) => {
    mockListeners.add(l)
    return () => mockListeners.delete(l)
  }
}))
jest.mock('../../../shared/api/realtime', () => ({ realtime: { subscribe: jest.fn(), unsubscribe: jest.fn() }, onRealtimeReconnect: () => () => {} }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../chat/store/mediaToken', () => ({ ensureMediaToken: jest.fn().mockResolvedValue('tk'), invalidateMediaToken: jest.fn() }))
jest.mock('../../servers/api/roles', () => ({ listServerRoles: jest.fn(() => new Promise(() => {})) }))
jest.mock('../api/forum', () => ({ getForumSettings: jest.fn(), listPosts: jest.fn() }))

const emit = (type: string, payload: object) => act(async () => mockListeners.forEach((l) => l({ type, payload })))
const settings: ForumSettings = { channel_id: 'f1', guidelines: 'Um assunto por post.', default_sort: 'created', require_tag: false, tags: [{ id: 'g1', name: 'Bug', emoji: '🐛' }, { id: 'g2', name: 'Ideia', emoji: '' }] }
const image = { id: 'img1', kind: 'image' as const, content_type: 'image/png', filename: 'a.png', size_bytes: 1 }
const base = { channelId: 'f1', name: 'ideias', serverId: 's1', onOpenPost: jest.fn(), onNewPost: jest.fn(), onBack: jest.fn() }

const allow = (permissions: number) => useServerRolesStore.setState({ byServer: { s1: [{ id: 'e', position: 0, permissions, is_default: true }] } } as never)

beforeEach(() => {
  jest.clearAllMocks()
  useAuthStore.setState({ user: { id: 'bia' } as never })
  useMyRolesStore.setState({ userId: 'bia', byServer: { s1: [] } })
  useUnreadStore.getState().reset()
  useServersStore.setState({ servers: [{ id: 's1', name: 'Sala', owner_id: 'dono' }], channelsByServer: { s1: [{ id: 'f1', server_id: 's1', name: 'ideias', type: 'forum', overwrites: [] }] } } as never)
  allow(Perm.VIEW_CHANNEL | Perm.SEND_MESSAGES)
  jest.mocked(getForumSettings).mockResolvedValue(settings)
  jest.mocked(listPosts).mockResolvedValue({ pinned: [post({ id: 'fixo', name: 'Leia antes', pinned: true })], posts: [post({ image, tag_ids: ['g1'], message_count: 4 })] })
})

describe('ForumScreen', () => {
  it('abre na ordem padrão, com os fixados no topo, e cada post mostra o que tem', async () => {
    await render(<ForumScreen {...base} />)
    const rows = await screen.findAllByRole('button', { name: /^Post/ })
    expect(rows.map((r) => r.props.accessibilityLabel)).toEqual(['Post fixado Leia antes, de Ana', 'Post Áudio falhando, de Ana'])
    expect(listPosts).toHaveBeenCalledTimes(1)
    expect(listPosts).toHaveBeenCalledWith('f1', { sort: 'created', tag: undefined, q: '' })
    expect(screen.getAllByText('começou hoje cedo')).toHaveLength(2)
    expect(screen.getByText(/^3 respostas · /)).toBeOnTheScreen()
    expect(await screen.findByTestId('post-imagem')).toBeOnTheScreen()
    await fireEvent.press(rows[1])
    expect(base.onOpenPost).toHaveBeenCalledWith(expect.objectContaining({ id: 'p1' }))
  })

  it('filtra por etiqueta (tocar de novo tira), ordena e busca pelo título', async () => {
    await render(<ForumScreen {...base} />)
    await fireEvent.press(await screen.findByRole('radio', { name: 'Etiqueta Bug' }))
    await waitFor(() => expect(listPosts).toHaveBeenLastCalledWith('f1', { sort: 'created', tag: 'g1', q: '' }))
    await fireEvent.press(screen.getByRole('radio', { name: 'Etiqueta Bug' }))
    await fireEvent.press(screen.getByRole('radio', { name: 'Atividade recente' }))
    await waitFor(() => expect(listPosts).toHaveBeenLastCalledWith('f1', { sort: 'activity', tag: undefined, q: '' }))
    jest.mocked(listPosts).mockResolvedValue({ posts: [] })
    await fireEvent.changeText(screen.getByLabelText('Buscar posts pelo título'), 'som ')
    await waitFor(() => expect(listPosts).toHaveBeenLastCalledWith('f1', { sort: 'activity', tag: undefined, q: 'som' }))
    expect(await screen.findByText('Nenhum post encontrado')).toBeOnTheScreen()
  })

  it('post novo entra ao vivo; etiqueta criada no desktop aparece', async () => {
    await render(<ForumScreen {...base} />)
    await screen.findAllByRole('button', { name: /^Post/ })
    await emit('forum:post', { server_id: 's1', channel_id: 'f1', post: post({ id: 'n', name: 'Recém-criado' }) })
    expect(screen.getByRole('button', { name: 'Post Recém-criado, de Ana' })).toBeOnTheScreen()
    await emit('forum:update', { server_id: 's1', settings: { ...settings, tags: [{ id: 'g3', name: 'Resolvido', emoji: '' }] } })
    expect(screen.getByRole('radio', { name: 'Etiqueta Resolvido' })).toBeOnTheScreen()
  })

  it('aberto, é a sala da frente e zera as não lidas dele', async () => {
    useUnreadStore.getState().add('f1', 's1')
    await render(<ForumScreen {...base} />)
    expect(useActiveRoomStore.getState().active).toEqual({ kind: 'channel', id: 'f1' })
    expect(useUnreadStore.getState().byServer.s1).toBeUndefined()
  })

  it('"Novo post" só para quem pode criar; diretrizes e notificações no topo', async () => {
    const { rerender } = await render(<ForumScreen {...base} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Novo post' }))
    expect(base.onNewPost).toHaveBeenCalled()
    await fireEvent.press(await screen.findByRole('button', { name: 'Diretrizes do fórum' }))
    expect(screen.getByText('Um assunto por post.')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Notificações' }))
    expect(useNotifySettingsStore.getState().modal).toEqual({ serverId: 's1', channelId: 'f1', name: 'ideias', kind: 'forum' })
    await act(async () => allow(Perm.VIEW_CHANNEL))
    await rerender(<ForumScreen {...base} />)
    expect(screen.queryByRole('button', { name: 'Novo post' })).toBeNull()
  })

  it('falhou ao carregar: tentar de novo; vazio convida a criar', async () => {
    jest.mocked(listPosts).mockRejectedValueOnce(new Error('rede')).mockResolvedValueOnce({ posts: [] })
    await render(<ForumScreen {...base} />)
    await fireEvent.press(await screen.findByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByText('Nenhum post ainda')).toBeOnTheScreen()
  })

  it('a etiqueta do filtro foi apagada no desktop: o filtro cai', async () => {
    await render(<ForumScreen {...base} />)
    await fireEvent.press(await screen.findByRole('radio', { name: 'Etiqueta Bug' }))
    await waitFor(() => expect(listPosts).toHaveBeenLastCalledWith('f1', { sort: 'created', tag: 'g1', q: '' }))
    await emit('forum:update', { server_id: 's1', settings: { ...settings, tags: [settings.tags[1]] } })
    await waitFor(() => expect(listPosts).toHaveBeenLastCalledWith('f1', { sort: 'created', tag: undefined, q: '' }))
  })

  it('post fixado que não estava carregado: "Atividade nova" relê a lista', async () => {
    await render(<ForumScreen {...base} />)
    await screen.findAllByRole('button', { name: /^Post/ })
    await emit('topic:update', { parent_id: 'f1', topic: post({ id: 'z', pinned: true, message_count: 3 }) })
    await fireEvent.press(screen.getByRole('button', { name: 'Atividade nova: atualizar a lista' }))
    await waitFor(() => expect(screen.queryByText('Atividade nova')).toBeNull())
    expect(listPosts).toHaveBeenCalledTimes(2)
  })
})
