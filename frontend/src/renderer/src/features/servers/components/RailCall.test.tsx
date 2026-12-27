import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { CallState } from '../../call/store/callStore'
import type { ConversationSummary } from '../../chat/api/conversations'
import { RailCallView } from './RailCall'

// Só os stores e a rota da chamada: eles puxam o áudio da call (AudioWorkletNode não existe no Node).
vi.mock('../../call/store/callStore', () => ({ useCallStore: vi.fn() }))
vi.mock('../../call/store/currentCallRoute', () => ({ currentCallRoute: vi.fn() }))
vi.mock('../../call/hooks/useGroupCall', () => ({ useCallGroup: vi.fn() }))
vi.mock('../../chat/store/chatStore', () => ({ useChatStore: vi.fn() }))

type Call = Parameters<typeof RailCallView>[0]['call']
const ana = { id: 'u1', username: 'ana', display_name: 'Ana', avatar_url: '/api/avatars/ana' }
const call = (over: Partial<CallState>): Call =>
  ({ status: 'active', type: 'dm', conversationId: 'c1', participants: [ana], ...over }) as Call
const group = { id: 'c2', type: 'group', name: 'Turma', members: [] } as unknown as ConversationSummary

const dm = { id: 'c1', type: 'dm', other_user: { ...ana, avatar_url: '/api/avatars/da-conversa' } } as unknown as ConversationSummary

const render = (c: Call, over: { conv?: ConversationSummary; groupTitle?: string; unread?: number } = {}): string =>
  renderToStaticMarkup(
    <RailCallView call={c} conv={over.conv} groupTitle={over.groupTitle ?? null} unread={over.unread ?? 0} onOpen={() => {}} />
  )

describe('chamada privada no trilho (#921)', () => {
  it('mostra o rosto de quem está comigo, já enquanto chama', () => {
    for (const status of ['active', 'outgoing'] as const) {
      const html = render(call({ status }))
      expect(html).toContain('aria-label="Ana, em chamada"')
      expect(html).toContain('/api/avatars/ana')
      expect(html).toContain('data-voice="mine"')
    }
  })

  it('ao ligar, a foto vem da conversa: a chamada só recebe a dela quando a pessoa atende', () => {
    const html = render(call({ status: 'outgoing', participants: [{ id: 'u1', username: 'ana', display_name: 'Ana' }] }), { conv: dm })
    expect(html).toContain('/api/avatars/da-conversa')
  })

  it('no grupo, o ícone e o nome do grupo', () => {
    const html = render(call({ type: 'group', conversationId: 'c2' }), { conv: group, groupTitle: 'Turma' })
    expect(html).toContain('aria-label="Turma, em chamada"')
  })

  it('com mensagem não lida na mesma conversa, é um item só com os dois selos', () => {
    const html = render(call({}), { unread: 3 })
    expect(html).toContain('aria-label="Ana, em chamada, 3 mensagens não lidas"')
    expect(html).toContain('>3</span>')
    expect(html.match(/<button/g)).toHaveLength(1)
  })

  it('fora de chamada ou em canal de voz de servidor, nada', () => {
    expect(render(call({ status: 'idle' }))).toBe('')
    expect(render(call({ type: 'channel' }))).toBe('')
  })
})
