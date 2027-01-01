import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { Vibration } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { drag } from '../../../../tests/mocks/drag'
import { SheetProvider } from '../../../shared/ui/sheet/sheetHost'
import { useUnreadStore } from '../../chat/store/unreadStore'
import * as rowLabel from '../lib/channelRowLabel'
import type { Channel } from '../api/channels'
import { topicFixture } from '../../topics/lib/topicFixture'
import { useTopicsStore } from '../../topics/store/topicsStore'
import { ChannelList } from './ChannelList'
import { useVoiceChannelsStore } from '../../call/store/voiceChannelsStore'
import { useAuthStore } from '../../auth/store/authStore'
import { useChannelEditorStore } from '../store/channelEditorStore'
import { collapsedCategoriesPref } from '../store/collapsedCategoriesPref'
import { hideMutedPref } from '../store/hideMutedPref'
import { useServerMembersStore } from '../store/serverMembersStore'
import { useServerRolesStore } from '../store/serverRolesStore'
import { useServersStore } from '../store/serversStore'
import { useNotifySettingsStore } from '../../notifications/store/notifySettingsStore'

const mockPush = jest.fn()
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }))
jest.mock('react-native-safe-area-context', () => ({ ...jest.requireActual('react-native-safe-area-context'), useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../api/members', () => ({ getServerDetail: jest.fn(() => new Promise(() => {})) }))
jest.mock('../api/roles', () => ({ listServerRoles: jest.fn(() => new Promise(() => {})) }))
jest.mock('../../events/api/events', () => ({ fetchEvents: jest.fn(() => Promise.resolve([])), fetchGoing: jest.fn(), sendRsvp: jest.fn(), eventBannerUrl: jest.fn() }))

const channelRowLabel = jest.spyOn(rowLabel, 'channelRowLabel')

beforeEach(() => useUnreadStore.getState().reset())

const ch = (id: string, name: string, type: Channel['type']): Channel => ({
  id,
  server_id: 's',
  name,
  type,
  created_by: 'u',
  created_at: '',
  updated_at: ''
})
const channels = [ch('t1', 'geral', 'text'), ch('v1', 'sala-1', 'voice')]
const base = { serverName: 'BH RX', error: false, onOpenChannel: () => {}, onRetry: () => {} }

describe('ChannelList', () => {
  it('mostra o servidor e as seções de texto e voz', async () => {
    await render(<ChannelList {...base} channels={channels} />)
    expect(screen.getByText('BH RX')).toBeOnTheScreen()
    expect(screen.getByText('Canais de texto')).toBeOnTheScreen()
    expect(screen.getByText('Canais de voz')).toBeOnTheScreen()
  })

  it('com a organização, mostra as categorias e os canais soltos sem título', async () => {
    const layout = {
      categories: [{ id: 'jogos', name: 'Jogos', position: 0 }],
      channels: [
        { channel_id: 't1', category_id: null, position: 0 },
        { channel_id: 'v1', category_id: 'jogos', position: 0 }
      ]
    }
    await render(<ChannelList {...base} channels={channels} layout={layout} />)
    expect(screen.getByText('Jogos')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'geral' })).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'sala-1' })).toBeOnTheScreen()
    expect(screen.queryByText('Canais de texto')).toBeNull()
  })

  it('tocar num canal de texto abre ele', async () => {
    const onOpenChannel = jest.fn()
    await render(<ChannelList {...base} channels={channels} onOpenChannel={onOpenChannel} />)
    await fireEvent.press(screen.getByRole('button', { name: 'geral' }))
    expect(onOpenChannel).toHaveBeenCalledWith(expect.objectContaining({ id: 't1' }))
  })

  it('tocar num canal de voz entra na chamada em vez de abrir chat', async () => {
    const onOpenChannel = jest.fn()
    const onJoinVoice = jest.fn()
    await render(<ChannelList {...base} channels={channels} onOpenChannel={onOpenChannel} onJoinVoice={onJoinVoice} />)
    await fireEvent.press(screen.getByRole('button', { name: 'sala-1' }))
    expect(onOpenChannel).not.toHaveBeenCalled()
    expect(onJoinVoice).toHaveBeenCalledWith(expect.objectContaining({ id: 'v1' }))
  })

  it('canal de voz: o balão abre o chat dele sem entrar na call', async () => {
    const onOpenChannel = jest.fn()
    const onJoinVoice = jest.fn()
    await render(<ChannelList {...base} channels={channels} onOpenChannel={onOpenChannel} onJoinVoice={onJoinVoice} />)
    expect(screen.queryByRole('button', { name: 'Chat de geral' })).toBeNull()
    await fireEvent.press(screen.getByRole('button', { name: 'Chat de sala-1' }))
    expect(onOpenChannel).toHaveBeenCalledWith(expect.objectContaining({ id: 'v1' }))
    expect(onJoinVoice).not.toHaveBeenCalled()
  })

  it('mostra embaixo do canal de voz quem está nele', async () => {
    const voice = { muted: false, deafened: false, serverMuted: false, serverDeafened: false }
    const ana = { id: 'u1', username: 'ana', display_name: 'Ana', avatar_url: 'https://cdn/ana.gif', voice }
    const bia = { id: 'u2', username: 'bia', display_name: 'Bia', voice: { ...voice, muted: true } }
    const caio = { id: 'u3', username: 'caio', display_name: 'Caio', voice: { ...voice, muted: true, serverDeafened: true } }
    await render(<ChannelList {...base} channels={channels} voiceMembers={{ v1: [ana, bia, caio] }} />)
    expect(screen.getByText('Ana')).toBeOnTheScreen()
    expect(screen.getByLabelText('Foto de Ana')).toBeOnTheScreen()
    expect(screen.getByLabelText('Bia, silenciado')).toBeOnTheScreen()
    expect(screen.getByLabelText('Caio, ensurdecido')).toBeOnTheScreen()
  })

  // Regressão: o leitor de tela não dizia quais canais tinham mensagem nova.
  it('canal com mensagem não lida ganha o selo e o leitor de tela diz quantas; os outros não', async () => {
    useUnreadStore.setState({ byChannel: { t2: 4 }, mentionsByChannel: {} })
    await render(<ChannelList {...base} channels={[ch('t1', 'geral', 'text'), ch('t2', 'avisos', 'text')]} />)
    expect(screen.getByRole('button', { name: 'avisos, 4 mensagens não lidas' })).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'geral' })).toBeOnTheScreen()
    await act(async () => useUnreadStore.setState({ mentionsByChannel: { t1: 1 } }))
    expect(screen.getByRole('button', { name: 'geral, 1 menção' })).toBeOnTheScreen()
  })

  // Regressão: qualquer não lida redesenhava a lista inteira.
  it('mensagem num canal só redesenha a linha dele', async () => {
    await render(<ChannelList {...base} channels={channels} />)
    const before = channelRowLabel.mock.calls.length
    await act(async () => useUnreadStore.setState({ byChannel: { t1: 1 } }))
    expect(channelRowLabel.mock.calls.slice(before).map(([channel]) => (channel as Channel).id)).toEqual(['t1'])
  })

  it('ainda carregando: mostra que está carregando; puxar para baixo lê de novo', async () => {
    const onRetry = jest.fn().mockResolvedValue(undefined)
    await render(<ChannelList {...base} channels={[]} loading onRetry={onRetry} />)
    expect(screen.getByLabelText('Carregando')).toBeOnTheScreen()
    await act(async () => screen.getByTestId('lista-de-canais').props.refreshControl.props.onRefresh())
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('falha ao carregar os canais: oferece tentar de novo', async () => {
    const onRetry = jest.fn()
    await render(<ChannelList {...base} channels={[]} error onRetry={onRetry} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(onRetry).toHaveBeenCalled()
  })

  it('sino do servidor abre as notificações; canal silenciado esmaece e não mostra o selo', async () => {
    useNotifySettingsStore.setState({ servers: {}, channels: { t1: { muted: true, muted_until: null, level: 'all', suppress_everyone: false } }, modal: null })
    useUnreadStore.setState({ byChannel: { t1: 3 } })
    await render(<ChannelList {...base} serverId="s" channels={channels} />)
    expect(screen.getByRole('button', { name: 'geral, silenciado' })).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Notificações do servidor' }))
    expect(useNotifySettingsStore.getState().modal).toEqual({ serverId: 's', name: 'BH RX' })
  })

  it('canal com mensagem nova: arrastar a linha para a esquerda marca como lido, sem abrir', async () => {
    jest.spyOn(Vibration, 'vibrate').mockImplementation(() => {})
    const onOpenChannel = jest.fn()
    useNotifySettingsStore.setState({ servers: {}, channels: {}, modal: null })
    useUnreadStore.getState().add('t1', 's')
    await render(
      <GestureHandlerRootView>
        <SheetProvider>
          <ChannelList {...base} serverId="s" channels={channels} onOpenChannel={onOpenChannel} />
        </SheetProvider>
      </GestureHandlerRootView>
    )
    await drag('lido-t1', { translationX: -90 })
    expect(useUnreadStore.getState().byChannel.t1).toBeUndefined()
    expect(onOpenChannel).not.toHaveBeenCalled()
    // Sem nada novo, o gesto fica quieto.
    await drag('lido-v1', { translationX: -90 })
    expect(Vibration.vibrate).toHaveBeenCalledTimes(1)
  })

  it('tocar no nome do servidor abre o menu', async () => {
    const onOpenMenu = jest.fn()
    await render(<ChannelList {...base} serverId="s" channels={channels} onOpenMenu={onOpenMenu} />)
    await fireEvent.press(screen.getByRole('button', { name: 'BH RX, menu do servidor' }))
    expect(onOpenMenu).toHaveBeenCalled()
  })

  it('segurar canal e título de categoria abre os menus', async () => {
    const onLongPressChannel = jest.fn()
    const onLongPressCategory = jest.fn()
    const layout = { categories: [{ id: 'jogos', name: 'Jogos', position: 0 }], channels: [{ channel_id: 'v1', category_id: 'jogos', position: 0 }] }
    await render(<ChannelList {...base} channels={channels} layout={layout} onLongPressChannel={onLongPressChannel} onLongPressCategory={onLongPressCategory} />)
    await fireEvent(screen.getByRole('button', { name: /^geral/ }), 'longPress')
    expect(onLongPressChannel).toHaveBeenCalledWith(channels[0])
    await fireEvent(screen.getByRole('button', { name: 'Categoria Jogos' }), 'longPress')
    expect(onLongPressCategory).toHaveBeenCalledWith(layout.categories[0])
  })
})

describe('ChannelList: recolher e ocultar', () => {
  const layout = {
    categories: [
      { id: 'jogos', name: 'Jogos', position: 0 },
      { id: 'casa', name: 'Casa', position: 1 }
    ],
    channels: [
      { channel_id: 't1', category_id: 'casa', position: 0, synced: false },
      { channel_id: 'v1', category_id: 'jogos', position: 0, synced: true }
    ]
  }
  const list = (extra = {}) => render(<ChannelList {...base} serverId="s" channels={channels} layout={layout} {...extra} />)
  beforeEach(() => {
    useAuthStore.setState({ user: { id: 'eu' } as never })
    useNotifySettingsStore.getState().reset()
    useUnreadStore.getState().reset()
    collapsedCategoriesPref.set('eu', 's', [])
    hideMutedPref.set('eu', 's', false)
  })

  it('tocar no título recolhe a categoria; tocar de novo abre', async () => {
    await list()
    const title = () => screen.getByRole('button', { name: 'Categoria Jogos' })
    await fireEvent.press(title())
    expect(title()).toBeCollapsed()
    expect(screen.queryByRole('button', { name: 'sala-1' })).toBeNull()
    expect(screen.getByRole('button', { name: 'geral' })).toBeOnTheScreen()
    await fireEvent.press(title())
    expect(screen.getByRole('button', { name: 'sala-1' })).toBeOnTheScreen()
  })

  it('quem só participa também tem o menu da categoria, sem o de criar canal', async () => {
    await list()
    expect(screen.queryByRole('button', { name: 'Criar canal em Jogos' })).toBeNull()
    await fireEvent(screen.getByRole('button', { name: 'Categoria Jogos' }), 'longPress')
    expect(useChannelEditorStore.getState().dialog).toEqual({ kind: 'category-menu', serverId: 's', category: layout.categories[0] })
  })

  it('quem gerencia canais cria um direto na categoria', async () => {
    await list({ onLongPressCategory: jest.fn() })
    await fireEvent.press(screen.getByRole('button', { name: 'Criar canal em Casa' }))
    expect(useChannelEditorStore.getState().dialog).toEqual({ kind: 'create-channel', serverId: 's', categoryId: 'casa' })
  })

  it('ocultar canais silenciados: some o silenciado sem nada novo, volta quando chega mensagem', async () => {
    useNotifySettingsStore.setState({ servers: {}, channels: { t1: { muted: true, muted_until: null, level: 'all', suppress_everyone: false } } })
    await list()
    expect(screen.getByRole('button', { name: /^geral/ })).toBeOnTheScreen()
    await act(async () => hideMutedPref.set('eu', 's', true))
    expect(screen.queryByRole('button', { name: /^geral/ })).toBeNull()
    await act(async () => useUnreadStore.getState().add('t1', 's'))
    expect(screen.getByRole('button', { name: /^geral/ })).toBeOnTheScreen()
  })

  it('canal que não segue a categoria: a bola aparece só para quem gerencia canais', async () => {
    const label = 'Permissões próprias: este canal não segue a categoria'
    useServersStore.setState({ servers: [{ id: 's', name: 'BH RX', owner_id: 'dono' }], layoutByServer: { s: layout } })
    useServerMembersStore.setState({ byServer: { s: [{ user_id: 'eu' }, { user_id: 'dono' }] } })
    useServerRolesStore.setState({ byServer: { s: [{ id: 'e', position: 0, permissions: 0, is_default: true }] } })
    await list()
    expect(screen.queryByLabelText(label)).toBeNull()
    await act(async () => useAuthStore.setState({ user: { id: 'dono' } as never }))
    expect(screen.getAllByLabelText(label)).toHaveLength(1)
  })
})

describe('ChannelList: tópicos e fóruns', () => {
  const fresh = (over = {}) => topicFixture({ parent_id: 't1', last_activity_at: new Date().toISOString(), ...over })
  beforeEach(() => {
    mockPush.mockClear()
    useTopicsStore.getState().reset()
    useNotifySettingsStore.getState().reset()
  })

  it('os tópicos ativos aparecem embaixo do canal; tocar abre', async () => {
    useTopicsStore.getState().put(fresh({ id: 'a' }))
    useTopicsStore.getState().put(fresh({ id: 'b', name: 'Velho', archived: true }))
    useUnreadStore.setState({ byChannel: { a: 2 } })
    await render(<ChannelList {...base} channels={channels} />)
    expect(screen.queryByRole('button', { name: 'Tópico Velho' })).toBeNull()
    expect(screen.getAllByLabelText('Mensagens não lidas')).toHaveLength(1)
    await fireEvent.press(screen.getByRole('button', { name: 'Tópico Raid de sábado' }))
    expect(mockPush.mock.calls[0][0].params.topicId).toBe('a')
  })

  it('muitos tópicos: os outros atrás do "Mais"; canal silenciado esmaece e tira o ponto', async () => {
    Array.from({ length: 7 }, (_, i) => useTopicsStore.getState().put(fresh({ id: `x${i}`, name: `Assunto ${i}` })))
    useNotifySettingsStore.setState({ channels: { t1: { muted: true, muted_until: null, level: 'all', suppress_everyone: false } } })
    useUnreadStore.setState({ byChannel: { x0: 1 } })
    await render(<ChannelList {...base} channels={channels} />)
    expect(screen.getAllByRole('button', { name: /^Tópico Assunto \d, silenciado$/ })).toHaveLength(5)
    expect(screen.queryByLabelText('Mensagens não lidas')).toBeNull()
    await fireEvent.press(screen.getByRole('button', { name: 'Mais 2 tópicos' }))
    expect(screen.getAllByRole('button', { name: /^Tópico Assunto/ })).toHaveLength(7)
  })

  it('canal de fórum entra na lista e abre como canal, sem entrar em chamada', async () => {
    const onOpenChannel = jest.fn()
    const onJoinVoice = jest.fn()
    await render(<ChannelList {...base} channels={[...channels, ch('f1', 'ideias', 'forum')]} onOpenChannel={onOpenChannel} onJoinVoice={onJoinVoice} />)
    expect(screen.getByText('Fóruns')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'ideias' }))
    expect(onOpenChannel).toHaveBeenCalledWith(expect.objectContaining({ id: 'f1' }))
    expect(onJoinVoice).not.toHaveBeenCalled()
  })
})

describe('ChannelList: eventos', () => {
  it('o calendário do topo abre os eventos do servidor', async () => {
    jest.requireMock('../../events/api/events').fetchEvents.mockResolvedValue([])
    await render(<ChannelList {...base} serverId="s1" channels={[]} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Eventos do servidor' }))
    expect(await screen.findByText('Nenhum evento marcado')).toBeOnTheScreen()
  })

  it('sala trancada mostra o cadeado e avisa no rótulo da linha', async () => {
    useVoiceChannelsStore.setState({ channels: { v1: { call: { id: 'c1', type: 'channel', channel_id: 'v1', initiator_id: 'u', status: 'active', locked: true }, participants: [{ user_id: 'u' }] } } })
    await render(<ChannelList {...base} channels={channels} />)
    expect(screen.getByRole('button', { name: 'sala-1, sala trancada' })).toBeOnTheScreen()
    useVoiceChannelsStore.getState().reset()
  })
})
