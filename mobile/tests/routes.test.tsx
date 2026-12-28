import { act, fireEvent, waitFor } from '@testing-library/react-native'
import * as Notifications from 'expo-notifications'
import { router } from 'expo-router'
import { getMockContext, renderRouter, screen } from 'expo-router/testing-library'
import { loadTokens } from '../src/features/auth/lib/secureTokens'
import { useAuthStore } from '../src/features/auth/store/authStore'
import { useCallSessionStore } from '../src/features/call/store/callSessionStore'
import { useIncomingCallStore } from '../src/features/call/store/incomingCallStore'
import { startCall } from '../src/features/call/api/calls'
import { listConversations } from '../src/features/chat/api/conversations'
import { useActiveRoomStore } from '../src/features/chat/store/activeRoomStore'
import { createPost, listPosts } from '../src/features/forum/api/forum'
import { postFixture } from '../src/features/forum/lib/postFixture'
import { useGuestSessionStore } from '../src/features/guests/store/guestSessionStore'
import { usePendingLinkStore } from '../src/features/links/store/pendingLinkStore'
import { useAuthorizationStore } from '../src/features/oauth/store/authorizationStore'
import { redirectSystemPath } from '../app/+native-intent'
import { useServersStore } from '../src/features/servers/store/serversStore'
import { getTopic } from '../src/features/topics/api/topics'
import { topicFixture } from '../src/features/topics/lib/topicFixture'

jest.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: jest.fn().mockResolvedValue(true),
  hideAsync: jest.fn().mockResolvedValue(true)
}))
jest.mock('../src/features/auth/lib/secureTokens', () => ({
  loadTokens: jest.fn().mockResolvedValue({ accessToken: null, refreshToken: null }),
  saveTokens: jest.fn().mockResolvedValue(undefined),
  clearTokens: jest.fn().mockResolvedValue(undefined)
}))
jest.mock('expo-secure-store')
jest.mock('../src/features/servers/api/servers', () => ({ listServers: jest.fn().mockResolvedValue([]) }))
jest.mock('../src/features/servers/api/channels', () => ({ listChannels: jest.fn().mockResolvedValue([]) }))
jest.mock('../src/features/topics/api/topics', () => ({
  listServerTopics: jest.fn().mockResolvedValue([]),
  listTopics: jest.fn().mockResolvedValue({ topics: [] }),
  getTopic: jest.fn()
}))
jest.mock('../src/features/forum/api/forum', () => ({
  getForumSettings: jest.fn().mockResolvedValue({ channel_id: 'f1', guidelines: '', default_sort: 'activity', require_tag: false, tags: [] }),
  listPosts: jest.fn(),
  createPost: jest.fn()
}))
jest.mock('../src/features/chat/api/messages', () => ({
  ...jest.requireActual('../src/features/chat/api/messages'),
  listRoomMessages: jest.fn().mockResolvedValue([]),
  sendRoomMessage: jest.fn(),
  sendConversationMessage: jest.fn()
}))
jest.mock('../src/features/chat/api/conversations', () => ({
  listConversations: jest.fn().mockResolvedValue([]),
  markConversationRead: jest.fn().mockResolvedValue(undefined),
  getOrCreateConversationWith: jest.fn()
}))
jest.mock('../src/features/friends/api/friends', () => ({
  getRelationship: jest.fn().mockResolvedValue({ type: 'none', mutual_friends: [], mutual_servers: [] }),
  listFriends: jest.fn().mockResolvedValue([]),
  listPending: jest.fn().mockResolvedValue([]),
  listBlocked: jest.fn().mockResolvedValue([])
}))
jest.mock('../src/features/friends/api/presence', () => ({ fetchPresence: jest.fn().mockResolvedValue({}) }))
jest.mock('../src/features/auth/api/auth', () => ({
  ...jest.requireActual('../src/features/auth/api/auth'),
  getMe: jest.fn().mockResolvedValue({ id: 'u1', username: 'ana', display_name: 'Ana', email: 'a@b.co' })
}))
jest.mock('../src/features/profile/api/users', () => ({
  getProfile: jest.fn().mockResolvedValue({ id: 'u9', username: 'zed', display_name: 'Zed' })
}))
jest.mock('../src/features/call/api/calls', () => ({
  listGroupCalls: jest.fn().mockResolvedValue([]),
  listServerCalls: jest.fn().mockResolvedValue([]),
  getCallState: jest.fn().mockResolvedValue({ call: null, participants: [] }),
  startCall: jest.fn().mockResolvedValue({ id: 'cl1', status: 'ringing' })
}))
// O pedido do microfone é a janela nativa do Android (vem antes de começar a chamada).
jest.mock('../src/features/call/lib/micPermission', () => ({ ensureMicPermission: jest.fn().mockResolvedValue(true) }))
jest.mock('../src/features/proposals/api/proposals', () => ({
  listProposals: jest.fn().mockResolvedValue({ proposals: [], is_tech: false }),
  listProposalMentions: jest.fn().mockResolvedValue([])
}))
// A folha de novidade cobre a tela na primeira vez no aparelho (e tira o que está embaixo do leitor de tela).
jest.mock('../src/features/announcements/lib/seenAnnouncements', () => ({
  readSeenAnnouncements: () => Promise.resolve(jest.requireActual('../src/features/announcements/lib/registry').ANNOUNCEMENTS.map((a: { id: string }) => a.id)),
  markAnnouncementSeen: jest.fn()
}))
jest.mock('../src/features/guests/api/guestInvites', () => {
  const pass = { server_id: 's9', server_name: 'BH RX', channel_id: 'v9', channel_name: 'Sala', expires_at: '2099-01-01T00:00:00Z', can_speak: true, can_stream: false }
  return {
    getGuestPreview: jest.fn().mockResolvedValue({ ...pass, inviter_name: 'Caio' }),
    getGuestPasses: jest.fn().mockResolvedValue([]),
    joinWithAccount: jest.fn().mockResolvedValue({ pass }),
    joinAsGuest: jest.fn().mockResolvedValue({ token: 'visita', user: { id: 'g1', username: 'visitante-1', display_name: 'Ana' }, pass })
  }
})
jest.mock('../src/features/bots/api/bots', () => ({ getBot: jest.fn().mockRejectedValue(new Error('fora')) }))
jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true,
  default: { addEventListener: jest.fn(() => jest.fn()) }
}))

// Importar as telas todas leva de 7 s (máquina livre) a mais de 1 min (ocupada e sem cache do Jest), e o
// primeiro renderRouter pagava isso dentro do limite do teste. Aqui, fora dos testes, não há limite.
// Timers falsos antes, como o renderRouter faz: o _layout liga um setInterval ao ser importado (fila de
// erros) e, com o relógio de verdade, o Jest não encerraria.
jest.useFakeTimers()
const routes = getMockContext('./app')
routes.keys().forEach((file: string) => routes(file))

const channel = (id: string, name: string, type: 'text' | 'forum') => ({ id, server_id: 's1', name, type, created_by: 'x', created_at: '', updated_at: '' })
/** Toque de verdade numa notificação: passa pelo useNotificationTap montado no app, que lê a rota da frente. */
const tapNotification = (data: object) =>
  act(async () =>
    jest.mocked(Notifications.addNotificationResponseReceivedListener).mock.calls.slice(-2).forEach(([listener]) => listener({ actionIdentifier: Notifications.DEFAULT_ACTION_IDENTIFIER, notification: { request: { identifier: 'n1', content: { data } } } } as never))
  )
const signIn = () => useAuthStore.setState({ status: 'signedIn', accessToken: 'a', refreshToken: 'r' })

/** O endereço que abriu o app, já passado pelo +native-intent (o renderRouter não passa por ele). */
const fromLink = (path: string) => ({ initialUrl: redirectSystemPath({ path, initial: true }) ?? '/' })

// Regressão: sem sessão o app abre em "/" e precisa cair no login, não em "Unmatched Route".
describe('rotas do app', () => {
  beforeEach(() => {
    useAuthStore.setState(useAuthStore.getInitialState(), true)
    useCallSessionStore.getState().reset()
    useIncomingCallStore.getState().clear()
    useGuestSessionStore.getState().clear()
    jest.mocked(listConversations).mockResolvedValue([])
  })

  it('sem sessão, "/" mostra o login', async () => {
    await renderRouter('./app', { initialUrl: '/' })
    expect(await screen.findByText('Com seu e-mail ou nome de usuário.')).toBeOnTheScreen()
    expect(screen.queryByText('Unmatched Route')).toBeNull()
  })

  it('com sessão, "/" mostra o trilho de servidores, a lista e o painel do usuário (sem abas)', async () => {
    await renderRouter('./app', { initialUrl: '/' })
    signIn()
    expect(await screen.findByRole('button', { name: 'Mensagens diretas' })).toBeOnTheScreen()
    expect(screen.getByLabelText('Encontre ou comece uma conversa')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Silenciar microfone' })).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Configurações' })).toBeOnTheScreen()
    expect(screen.queryByText('Notificações')).toBeNull()
  })

  it('sessão salva no Keystore: /canal/<id> abre o chat do canal em tela cheia', async () => {
    jest.mocked(loadTokens).mockResolvedValueOnce({ accessToken: 'a', refreshToken: 'r' })
    await renderRouter('./app', { initialUrl: '/canal/c1?name=geral' })
    expect(await screen.findByLabelText('Mensagem para #geral')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Voltar' })).toBeOnTheScreen()
    expect(await screen.findByText('Ainda não há mensagens aqui.')).toBeOnTheScreen()
  })

  it('o link de um bot abre a confirmação; sem a ficha dele, diz e oferece tentar de novo', async () => {
    jest.mocked(loadTokens).mockResolvedValueOnce({ accessToken: 'a', refreshToken: 'r' })
    await renderRouter('./app', { initialUrl: '/bots/11111111-2222-4333-8444-555555555555/adicionar' })
    expect(await screen.findByText('Adicionar bot')).toBeOnTheScreen()
    expect(await screen.findByText(/Este bot não existe mais/)).toBeOnTheScreen()
  })

  it('o link de um plugin abre a ficha; sem ela, diz e oferece tentar de novo', async () => {
    jest.mocked(loadTokens).mockResolvedValueOnce({ accessToken: 'a', refreshToken: 'r' })
    await renderRouter('./app', { initialUrl: '/plugins/11111111-2222-4333-8444-555555555555' })
    expect(await screen.findByText('Plugin')).toBeOnTheScreen()
    expect(await screen.findByRole('button', { name: 'Tentar de novo' })).toBeOnTheScreen()
  })

  it('um link de fora para o plugin aberto não abre plugin nenhum: cai no início', async () => {
    jest.mocked(loadTokens).mockResolvedValueOnce({ accessToken: 'a', refreshToken: 'r' })
    await renderRouter('./app', { initialUrl: '/plugins/aberto?servidor=s1&canal=c1' })
    expect(await screen.findByRole('button', { name: 'Mensagens diretas' })).toBeOnTheScreen()
    expect(screen.queryByTestId('webview')).toBeNull()
  })

  // Regressão: a seta de voltar não fazia nada na tela aberta por link ou notificação.
  it('aberta direto por link, a seta de voltar leva para o início', async () => {
    jest.mocked(loadTokens).mockResolvedValueOnce({ accessToken: 'a', refreshToken: 'r' })
    await renderRouter('./app', { initialUrl: '/canal/c1?name=geral' })
    await fireEvent.press(await screen.findByRole('button', { name: 'Voltar' }))
    expect(await screen.findByRole('button', { name: 'Mensagens diretas' })).toBeOnTheScreen()
    expect(screen).toHavePathname('/')
  })

  it('convite aberto sem conta: espera o login e abre depois dele', async () => {
    await renderRouter('./app', fromLink('https://app-salinha.bhrx.com.br/convite/K7P2QX9M'))
    expect(await screen.findByText('Com seu e-mail ou nome de usuário.')).toBeOnTheScreen()
    expect(usePendingLinkStore.getState().path).toBe('/convite/K7P2QX9M')
    await act(async () => signIn())
    await waitFor(() => expect(screen).toHavePathname('/convite/K7P2QX9M'))
    expect(usePendingLinkStore.getState().path).toBeNull()
  })

  it('convite que abriu o app com a sessão salva: abre por cima do início', async () => {
    jest.mocked(loadTokens).mockResolvedValueOnce({ accessToken: 'a', refreshToken: 'r' })
    await renderRouter('./app', fromLink('salinha://convite/K7P2QX9M'))
    await waitFor(() => expect(screen).toHavePathname('/convite/K7P2QX9M'))
    expect(router.canGoBack()).toBe(true)
  })

  it('pedido de um programa abre a tela de autorizar com o pedido inteiro, sem trocar o state', async () => {
    jest.mocked(loadTokens).mockResolvedValueOnce({ accessToken: 'a', refreshToken: 'r' })
    await renderRouter('./app', fromLink('https://app-salinha.bhrx.com.br/autorizar?client_id=abc&state=a%252Bb'))
    await waitFor(() => expect(screen).toHavePathname('/autorizar'))
    expect(useAuthorizationStore.getState().request).toMatchObject({ client_id: 'abc', state: 'a%2Bb' })
  })

  it('link de confirmar e-mail abre no app, com ou sem conta', async () => {
    await renderRouter('./app', fromLink('https://app-salinha.bhrx.com.br/verify-email'))
    expect(await screen.findByText('Este link é inválido ou expirou. Peça um novo.')).toBeOnTheScreen()
    expect(screen).toHavePathname('/confirmar-email')
  })

  it('link de visitante sem conta: entra com o nome, fica só na call e, ao sair, pode criar a conta', async () => {
    await renderRouter('./app', fromLink(`https://app-salinha.bhrx.com.br/visitante/${'t'.repeat(43)}`))
    await fireEvent.changeText(await screen.findByLabelText('Seu nome na call'), 'Ana')
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar na call' }))
    expect(await screen.findByLabelText('Sair da call de visitante')).toBeOnTheScreen()
    expect(useAuthStore.getState().status).toBe('guest')
    // Aqui não há mídia: a entrada falha e a tela oferece voltar ou sair.
    await fireEvent.press(await screen.findByRole('button', { name: 'Sair' }))
    await waitFor(() => expect(useAuthStore.getState().status).toBe('signedOut'))
    await fireEvent.press(await screen.findByRole('button', { name: 'Criar conta na Salinha' }))
    await waitFor(() => expect(screen).toHavePathname('/cadastro'))
  })

  it('link de visitante com conta: confirma e abre a visita dentro do app', async () => {
    jest.mocked(loadTokens).mockResolvedValueOnce({ accessToken: 'a', refreshToken: 'r' })
    await renderRouter('./app', fromLink(`https://app-salinha.bhrx.com.br/visitante/${'t'.repeat(43)}`))
    await fireEvent.press(await screen.findByRole('button', { name: 'Entrar na call' }))
    await waitFor(() => expect(screen).toHavePathname('/visitas/s9'))
    expect(await screen.findByLabelText('Voltar')).toBeOnTheScreen()
  })

  it('o tópico abre por cima do canal e o Voltar cai no canal', async () => {
    jest.mocked(loadTokens).mockResolvedValueOnce({ accessToken: 'a', refreshToken: 'r' })
    jest.mocked(getTopic).mockResolvedValue(topicFixture({ last_activity_at: new Date().toISOString() }))
    await renderRouter('./app', { initialUrl: '/canal/c1?name=geral&serverId=s1' })
    await screen.findByLabelText('Mensagem para #geral')
    useServersStore.setState({ channelsByServer: { s1: [channel('c1', 'geral', 'text')] } })
    await tapNotification({ type: 'mention', channel_id: 't1', parent_id: 'c1', server_id: 's1', name: 'Raid' })
    expect(await screen.findByLabelText('Mensagem em Raid de sábado')).toBeOnTheScreen()
    expect(useActiveRoomStore.getState().active).toEqual({ kind: 'channel', id: 't1' })
    await act(async () => router.back())
    expect(screen.getByLabelText('Mensagem para #geral')).toBeOnTheScreen()
    expect(useActiveRoomStore.getState().active).toEqual({ kind: 'channel', id: 'c1' })
  })

  it('tópico já aberto: o toque não empilha outro; coberto pelo perfil, volta para ele', async () => {
    jest.mocked(loadTokens).mockResolvedValueOnce({ accessToken: 'a', refreshToken: 'r' })
    jest.mocked(getTopic).mockResolvedValue(topicFixture({ last_activity_at: new Date().toISOString() }))
    await renderRouter('./app', { initialUrl: '/topico/t1?name=Raid&serverId=s1' })
    await screen.findByLabelText('Mensagem em Raid de sábado')
    useServersStore.setState({ channelsByServer: { s1: [channel('c1', 'geral', 'text')] } })
    const data = { type: 'mention', channel_id: 't1', parent_id: 'c1', server_id: 's1', name: 'Raid' }
    await tapNotification(data)
    expect(router.canGoBack()).toBe(false)
    await act(async () => router.push('/perfil/u9'))
    await screen.findAllByText(/^zed/)
    await tapNotification(data)
    expect(screen).toHavePathname('/topico/t1')
    expect(router.canGoBack()).toBe(false)
  })

  it('notificação de um post, vinda da tela inicial: o Voltar cai na lista do fórum', async () => {
    jest.mocked(loadTokens).mockResolvedValueOnce({ accessToken: 'a', refreshToken: 'r' })
    jest.mocked(getTopic).mockResolvedValue(postFixture({ last_activity_at: new Date().toISOString() }))
    jest.mocked(listPosts).mockResolvedValue({ pinned: [], posts: [postFixture()] })
    await renderRouter('./app', { initialUrl: '/' })
    await screen.findByRole('button', { name: 'Mensagens diretas' })
    useServersStore.setState({ channelsByServer: { s1: [channel('f1', 'ideias', 'forum')] } })
    await tapNotification({ type: 'mention', channel_id: 'p1', parent_id: 'f1', server_id: 's1', name: 'Áudio falhando' })
    expect(await screen.findByLabelText('Mensagem em Áudio falhando')).toBeOnTheScreen()
    await act(async () => router.back())
    expect(await screen.findByRole('button', { name: 'Post Áudio falhando, de Ana' })).toBeOnTheScreen()
  })

  it('publicar um post abre ele no lugar do formulário', async () => {
    jest.mocked(loadTokens).mockResolvedValueOnce({ accessToken: 'a', refreshToken: 'r' })
    jest.mocked(listPosts).mockResolvedValue({ pinned: [], posts: [] })
    jest.mocked(createPost).mockResolvedValue(postFixture({ last_activity_at: new Date().toISOString() }))
    await renderRouter('./app', { initialUrl: '/forum/f1?name=ideias&serverId=s1' })
    await fireEvent.press(await screen.findByRole('button', { name: 'Novo post' }))
    await fireEvent.changeText(await screen.findByLabelText('Título'), 'Áudio falhando')
    await fireEvent.changeText(screen.getByLabelText('Mensagem'), 'começou hoje')
    await fireEvent.press(screen.getByRole('button', { name: 'Publicar' }))
    expect(await screen.findByLabelText('Mensagem em Áudio falhando')).toBeOnTheScreen()
    await act(async () => router.back())
    expect(await screen.findByText('Nenhum post ainda.')).toBeOnTheScreen()
  })

  it('sessão salva: /amigos abre a tela de Amigos com as abas', async () => {
    jest.mocked(loadTokens).mockResolvedValueOnce({ accessToken: 'a', refreshToken: 'r' })
    await renderRouter('./app', { initialUrl: '/amigos' })
    expect(await screen.findByRole('tab', { name: 'Pendente' })).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Adicionar amigo' })).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Voltar' })).toBeOnTheScreen()
  })

  it('sessão salva: /dm/<id> abre a conversa 1 a 1 em tela cheia', async () => {
    jest.mocked(loadTokens).mockResolvedValueOnce({ accessToken: 'a', refreshToken: 'r' })
    await renderRouter('./app', { initialUrl: '/dm/d1?name=Paulo&type=dm' })
    expect(await screen.findByLabelText('Mensagem para @Paulo')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Voltar' })).toBeOnTheScreen()
  })

  it('sessão salva: /perfil/<id> abre o cartão da pessoa, com Voltar', async () => {
    jest.mocked(loadTokens).mockResolvedValueOnce({ accessToken: 'a', refreshToken: 'r' })
    await renderRouter('./app', { initialUrl: '/perfil/u9' })
    expect((await screen.findAllByText(/^zed/)).length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: 'Voltar' })).toBeOnTheScreen()
  })

  it('sessão salva: o nome no cabeçalho da DM 1 a 1 abre o perfil da outra pessoa', async () => {
    jest.mocked(loadTokens).mockResolvedValueOnce({ accessToken: 'a', refreshToken: 'r' })
    jest.mocked(listConversations).mockResolvedValue([
      {
        id: 'd1',
        type: 'dm',
        name: '',
        other_user: { id: 'u9', username: 'zed', display_name: 'Zed' },
        members: [],
        unread_count: 0,
        created_at: '',
        updated_at: ''
      }
    ])
    await renderRouter('./app', { initialUrl: '/dm/d1?name=Zed&type=dm' })
    await fireEvent.press(await screen.findByRole('button', { name: /^Zed, @zed/ }))
    expect((await screen.findAllByText(/^zed/)).length).toBeGreaterThan(0)
  })

  it('sessão salva: o botão de ligar da DM 1 a 1 inicia a chamada privada e abre a tela da chamada', async () => {
    jest.mocked(loadTokens).mockResolvedValueOnce({ accessToken: 'a', refreshToken: 'r' })
    await renderRouter('./app', { initialUrl: '/dm/d1?name=Zed&type=dm' })
    await fireEvent.press(await screen.findByRole('button', { name: 'Iniciar chamada de voz' }))
    await waitFor(() => expect(startCall).toHaveBeenCalledWith({ type: 'dm', conversation_id: 'd1' }))
    expect(await screen.findByRole('button', { name: 'Sair da chamada' })).toBeOnTheScreen()
  })

  it('sessão salva: /chamada mostra a tela da chamada em andamento', async () => {
    jest.mocked(loadTokens).mockResolvedValueOnce({ accessToken: 'a', refreshToken: 'r' })
    useCallSessionStore.getState().begin({ callId: 'c1', kind: 'channel', phase: 'active', channelId: 'v1', name: 'sala-1' })
    await renderRouter('./app', { initialUrl: '/chamada' })
    expect(await screen.findByRole('button', { name: 'Sair da chamada' })).toBeOnTheScreen()
    expect(screen.getByText('sala-1')).toBeOnTheScreen()
  })

  it('sessão salva: chamada de DM tocando abre a tela de atender sozinha', async () => {
    jest.mocked(loadTokens).mockResolvedValueOnce({ accessToken: 'a', refreshToken: 'r' })
    await renderRouter('./app', { initialUrl: '/' })
    await screen.findByRole('button', { name: 'Mensagens diretas' })
    useIncomingCallStore.getState().ring({ callId: 'c9', conversationId: 'cv', initiator: { id: 'u2', username: 'bia', display_name: 'Bia' } })
    expect(await screen.findByRole('button', { name: 'Atender' })).toBeOnTheScreen()
    expect(screen.getByText('Está te ligando')).toBeOnTheScreen()
  })
})
