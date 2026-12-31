import { Vibration } from 'react-native'
import { GestureHandlerRootView, State } from 'react-native-gesture-handler'
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils'
import { SheetProvider } from '../../../shared/ui/sheet/sheetHost'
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
import { ApiError } from '../../../shared/api/client'
import { useServerMembersStore } from '../../servers/store/serverMembersStore'
import { getForumSettings, listPosts, saveForumSettings, type ForumSettings } from '../api/forum'
import { useForumLayoutStore } from '../store/forumLayoutStore'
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
jest.mock('../../servers/api/members', () => ({ getServerDetail: jest.fn(() => new Promise(() => {})) }))
jest.mock('../api/forum', () => ({ getForumSettings: jest.fn(), listPosts: jest.fn(), saveForumSettings: jest.fn() }))
jest.mock('expo-secure-store', () => ({ getItem: () => null, setItemAsync: jest.fn(() => Promise.resolve()), deleteItemAsync: jest.fn(() => Promise.resolve()) }))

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
  useServerMembersStore.getState().reset()
  useForumLayoutStore.setState({ layout: 'list' })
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
    expect(screen.getAllByText('Ana: começou hoje cedo')).toHaveLength(2)
    expect(screen.getByText(/^3 respostas · criado /)).toBeOnTheScreen()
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
    await fireEvent.changeText(screen.getByLabelText('Buscar posts por título'), 'som ')
    await waitFor(() => expect(listPosts).toHaveBeenLastCalledWith('f1', { sort: 'activity', tag: undefined, q: 'som' }))
    expect(await screen.findByText('Nenhum post encontrado.')).toBeOnTheScreen()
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
    expect(await screen.findByText('Um assunto por post.')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Ajustes do fórum' })).toBeNull()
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
    expect(await screen.findByText('Nenhum post ainda.')).toBeOnTheScreen()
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

  it('o post mostra quantas mensagens não li e o apelido do autor no servidor', async () => {
    useServerMembersStore.setState({ byServer: { s1: [{ user_id: 'ana', username: 'ana', nickname: 'Capitã' }] } } as never)
    useUnreadStore.getState().add('p1', 's1')
    useUnreadStore.getState().add('p1', 's1')
    await render(<ForumScreen {...base} />)
    expect(await screen.findByRole('button', { name: 'Post Áudio falhando, de Capitã' })).toBeOnTheScreen()
    expect(screen.getByText('2 novas')).toBeOnTheScreen()
  })

  it('troca entre lista e galeria sem perder a busca, e a escolha fica no aparelho', async () => {
    await render(<ForumScreen {...base} />)
    await fireEvent.changeText(await screen.findByLabelText('Buscar posts por título'), 'som')
    await fireEvent.press(screen.getByRole('button', { name: 'Ver em galeria' }))
    expect(screen.getByRole('button', { name: 'Ver em lista' })).toBeOnTheScreen()
    expect(screen.getByLabelText('Buscar posts por título').props.value).toBe('som')
    expect(jest.requireMock('expo-secure-store').setItemAsync).toHaveBeenCalledWith('salinha.forum-layout', 'gallery')
  })

  describe('ajustes do fórum', () => {
    const openSettings = async () => {
      allow(Perm.VIEW_CHANNEL | Perm.SEND_MESSAGES | Perm.MANAGE_CHANNELS)
      await render(<ForumScreen {...base} />)
      await fireEvent.press(await screen.findByRole('button', { name: 'Ajustes do fórum' }))
      await screen.findByLabelText('Diretrizes')
    }

    it('quem gerencia o canal muda diretrizes, ordem e etiquetas', async () => {
      jest.mocked(saveForumSettings).mockResolvedValue(settings)
      await openSettings()
      await fireEvent.changeText(screen.getByLabelText('Diretrizes'), 'Seja claro.')
      await fireEvent.press(screen.getByRole('button', { name: 'Remover Bug' }))
      await fireEvent.press(screen.getByRole('button', { name: 'Adicionar etiqueta' }))
      await fireEvent.changeText(screen.getAllByLabelText('Nome da etiqueta')[1], 'ideia')
      await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }))
      expect(screen.getByText('Há duas etiquetas com o nome "ideia".')).toBeOnTheScreen()
      await fireEvent.changeText(screen.getAllByLabelText('Nome da etiqueta')[1], 'Dúvida')
      await fireEvent(screen.getByLabelText('Etiqueta obrigatória'), 'valueChange', true)
      await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }))
      expect(saveForumSettings).toHaveBeenCalledWith('f1', { guidelines: 'Seja claro.', default_sort: 'created', require_tag: true, tags: [{ id: 'g2', name: 'Ideia', emoji: '' }, { name: 'Dúvida', emoji: '' }] })
      await waitFor(() => expect(screen.queryByLabelText('Diretrizes')).toBeNull())
    })

    it('outra pessoa salvou no meio: só salva depois de carregar os novos', async () => {
      await openSettings()
      await emit('forum:update', { server_id: 's1', settings: { ...settings, guidelines: 'Regras novas.' } })
      expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled()
      await fireEvent.press(screen.getByRole('button', { name: 'Carregar os novos' }))
      expect(screen.getByLabelText('Diretrizes').props.value).toBe('Regras novas.')
      expect(screen.getByRole('button', { name: 'Salvar' })).toBeEnabled()
    })

    it('recusado: diz o motivo e o que foi escrito fica', async () => {
      jest.mocked(saveForumSettings).mockRejectedValue(new ApiError(400, 'x', 'invalid_forum_settings'))
      await openSettings()
      await fireEvent.changeText(screen.getByLabelText('Diretrizes'), 'Seja claro.')
      await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }))
      expect(await screen.findByText(/^Confira os ajustes: até 20 etiquetas/)).toBeOnTheScreen()
      expect(screen.getByLabelText('Diretrizes').props.value).toBe('Seja claro.')
    })
  })
})

describe('ForumScreen: gestos (#1038)', () => {
  it('arrastar a lista de posts para a direita volta para os canais', async () => {
    jest.spyOn(Vibration, 'vibrate').mockImplementation(() => {})
    await render(
      <GestureHandlerRootView>
        <SheetProvider>
          <ForumScreen {...base} />
        </SheetProvider>
      </GestureHandlerRootView>
    )
    await act(async () => fireGestureHandler(getByGestureTestId('forum-voltar'), [{ state: State.BEGAN, translationX: 0, velocityX: 0 }, { state: State.ACTIVE, translationX: 90, velocityX: 0 }, { state: State.END, translationX: 90, velocityX: 0 }]))
    expect(base.onBack).toHaveBeenCalledTimes(1)
  })
})
