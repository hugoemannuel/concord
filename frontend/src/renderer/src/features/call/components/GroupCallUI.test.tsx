import { beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  call: {} as Record<string, unknown>,
  calls: {} as Record<string, unknown>,
  conversations: [] as unknown[]
}))
const pick = vi.hoisted(
  () => (read: () => unknown) => (select: (s: unknown) => unknown) => select(read())
)
vi.mock('../store/callStore', () => ({ useCallStore: pick(() => state.call) }))
vi.mock('../store/groupCallStore', () => ({
  useGroupCallStore: pick(() => ({ calls: state.calls }))
}))
vi.mock('../store/groupCallActions', () => ({}))
vi.mock('../../chat/store/chatStore', () => ({
  useChatStore: pick(() => ({ conversations: state.conversations })),
  usePresenceStatus: () => 'online'
}))
vi.mock('../../auth/store/authStore', () => ({ useAuthStore: pick(() => ({ user: { id: 'me' } })) }))
vi.mock('../../personalNotes/hooks/useFriendNames', () => ({
  useFriendNicknames: () => ({}),
  useFriendLook: (_id: string, look: object) => look
}))
vi.mock('../hooks/useSpeaking', () => ({ default: () => new Set<string>() }))
vi.mock('../lib/callUtils', () => ({ useElapsed: () => 65, formatDuration: () => '01:05' }))
vi.mock('../../../shared/ui/Avatar', () => ({ default: ({ name }: { name: string }) => <i>{name}</i> }))
vi.mock('./CallStage', () => ({ default: () => <p>palco</p> }))
vi.mock('./CallControlsDock', () => ({ default: () => <p>controles</p> }))

import { renderToStaticMarkup } from 'react-dom/server'
import ConversationCallBadge from './ConversationCallBadge'
import GroupCallBanner from './GroupCallBanner'
import GroupCallButtons from './GroupCallButtons'
import GroupCallView from './GroupCallView'
import GroupRingList from './GroupRingList'

const person = (id: string, name: string): Record<string, string> => ({ id, username: id, display_name: name })
const running = { callId: 'c1', conversationId: 'g1', participants: ['ana', 'bia', 'caio'], ringing: [] as string[] }
const inCall = (over: object = {}): Record<string, unknown> => ({
  status: 'active', type: 'group', conversationId: 'g1', participants: [person('ana', 'Ana')],
  startedAt: 1, dmMinimized: false, ...over
})
const view = (): string => renderToStaticMarkup(<GroupCallView><p>chat</p></GroupCallView>)

beforeEach(() => {
  state.call = { status: 'idle', type: null, conversationId: null, participants: [] }
  state.calls = {}
  state.conversations = [
    { id: 'g1', type: 'group', name: 'Turma', members: [person('me', 'Eu'), person('ana', 'Ana'), person('dani', 'Dani')] }
  ]
})

describe('topo da conversa', () => {
  const html = (): string => renderToStaticMarkup(<GroupCallButtons conversationId="g1" />)
  it('sem chamada: voz e vídeo; em andamento: o aviso cuida; dentro: sair', () => {
    expect(html()).toContain('Iniciar chamada de voz')
    expect(html()).toContain('Iniciar chamada de vídeo')
    state.calls = { g1: running }
    expect(html()).toBe('')
    state.call = inCall()
    expect(html()).toContain('Sair da chamada')
  })
})

describe('aviso e lista de conversas', () => {
  it('só com chamada em andamento, com quantos estão nela', () => {
    expect(renderToStaticMarkup(<GroupCallBanner conversationId="g1" />)).toBe('')
    expect(renderToStaticMarkup(<ConversationCallBadge conversationId="g1" />)).toBe('')
    state.calls = { g1: running }
    const banner = renderToStaticMarkup(<GroupCallBanner conversationId="g1" />)
    expect(banner).toContain('Chamada em andamento')
    expect(banner).toContain('3 pessoas')
    expect(banner).toContain('Entrar')
    expect(renderToStaticMarkup(<ConversationCallBadge conversationId="g1" />)).toContain('Entrar na chamada: 3 pessoas')
    state.call = inCall()
    expect(renderToStaticMarkup(<ConversationCallBadge conversationId="g1" />)).toContain('Você está na chamada')
  })
})

describe('GroupCallView', () => {
  it('fora de uma chamada em grupo, só o chat', () => {
    expect(view()).toBe('<p>chat</p>')
  })
  it('sozinho e tocando: chamando; com gente: a duração', () => {
    state.calls = { g1: { ...running, participants: ['me'], ringing: ['ana'] } }
    state.call = inCall({ participants: [] })
    expect(view()).toContain('Chamando…')
    state.call = inCall()
    expect(view()).toContain('01:05')
    expect(view()).toContain('palco')
    expect(view()).not.toContain('chat')
  })
  it('oferece chamar quem não entrou, até todos entrarem', () => {
    state.call = inCall()
    state.calls = { g1: { ...running, participants: ['me', 'ana'] } }
    expect(view()).toContain('Chamar quem não entrou')
    state.calls = { g1: { ...running, participants: ['me', 'ana', 'dani'] } }
    expect(view()).not.toContain('Chamar quem não entrou')
  })
  it('minimizada: a barra com o grupo por cima do chat', () => {
    state.call = inCall({ dmMinimized: true })
    expect(view()).toContain('Turma')
    expect(view()).toContain('chat')
    expect(view()).not.toContain('palco')
  })
})

describe('GroupRingList', () => {
  const list = (people: unknown[], ringing: string[]): string =>
    renderToStaticMarkup(<GroupRingList people={people as never} call={{ ...running, ringing }} />)
  it('chamar cada um, ou o aviso de que já toca', () => {
    expect(list([person('dani', 'Dani')], [])).toContain('aria-label="Chamar Dani"')
    const html = list([person('dani', 'Dani')], ['dani'])
    expect(html).toContain('Chamando…')
    expect(html).not.toContain('aria-label="Chamar Dani"')
    expect(list([], [])).toContain('já está na chamada')
  })
})
