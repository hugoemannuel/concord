import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../../shared/api/client'
import { topicFixture as topic } from './topicFixture'
import type { Message } from '../../chat/api/messages'
import { openMessageTopic, openOrCreateTopic, runTopicAction, type TopicFlowDeps } from './topicFlows'

const deps = {
  api: {
    create: vi.fn(),
    update: vi.fn(),
    follow: vi.fn(),
    leave: vi.fn()
  },
  receive: vi.fn(),
  dialog: vi.fn(),
  notifications: vi.fn(),
  goToSource: vi.fn(),
  error: vi.fn()
}
const flows = deps as unknown as TopicFlowDeps

beforeEach(() => vi.resetAllMocks())

describe('runTopicAction', () => {
  it.each([
    ['close', { closed: true }],
    ['reopen', { closed: false }],
    ['pin', { pinned: true }],
    ['unpin', { pinned: false }]
  ] as const)('%s grava e guarda a resposta', async (action, change) => {
    const after = topic({ archived: true })
    deps.api.update.mockResolvedValue(after)
    await runTopicAction(action, topic(), flows)
    expect(deps.api.update).toHaveBeenCalledWith('t1', change)
    expect(deps.receive).toHaveBeenCalledWith(after)
  })

  it('seguir e sair', async () => {
    deps.api.follow.mockResolvedValue(topic({ joined: true }))
    deps.api.leave.mockResolvedValue(topic({ joined: false }))
    await runTopicAction('follow', topic(), flows)
    await runTopicAction('leave', topic(), flows)
    expect(deps.receive).toHaveBeenLastCalledWith(topic({ joined: false }))
  })

  it.each(['rename', 'archive', 'members', 'tags', 'delete'] as const)('%s abre o diálogo', async (action) => {
    await runTopicAction(action, topic(), flows)
    expect(deps.dialog).toHaveBeenCalledWith({ kind: action, topic: topic() })
  })

  it('notificações e mensagem de origem', async () => {
    await runTopicAction('notifications', topic(), flows)
    await runTopicAction('source', topic(), flows)
    expect(deps.notifications).toHaveBeenCalledWith(topic())
    expect(deps.goToSource).toHaveBeenCalledWith(topic())
  })

  it('recusado: avisa em português', async () => {
    deps.api.update.mockRejectedValue(new ApiError(403, 'x', 'topic_locked'))
    await runTopicAction('reopen', topic(), flows)
    expect(deps.error).toHaveBeenCalledWith('Este tópico foi fechado pela moderação.')
    expect(deps.receive).not.toHaveBeenCalled()
  })
})

describe('openOrCreateTopic', () => {
  it('cria e devolve o novo', async () => {
    deps.api.create.mockResolvedValue(topic({ joined: true }))
    await expect(openOrCreateTopic('c1', { name: 'Churrasco' }, flows)).resolves.toMatchObject({ id: 't1' })
    expect(deps.receive).toHaveBeenCalledWith(topic({ joined: true }))
  })

  it('a mensagem já tinha tópico: devolve o que existe, sem erro', async () => {
    deps.api.create.mockRejectedValue(
      new ApiError(409, 'x', 'topic_exists', { topic: topic({ id: 'antigo' }) })
    )
    await expect(
      openOrCreateTopic('c1', { name: 'x', source_message_id: 'm1' }, flows)
    ).resolves.toMatchObject({ id: 'antigo' })
  })

  it('outro erro sobe para o formulário', async () => {
    deps.api.create.mockRejectedValue(new ApiError(429, 'x', 'too_many_topics'))
    await expect(openOrCreateTopic('c1', { name: 'x' }, flows)).rejects.toMatchObject({ status: 429 })
  })
})

describe('openMessageTopic', () => {
  const on = { navigate: vi.fn(), dialog: vi.fn() }
  const msg = (extra: Partial<Message> = {}): Message => ({ id: 'm1', channel_id: 'c1', ...extra }) as Message

  it('sem tópico: abre o formulário com a mensagem de origem', () => {
    openMessageTopic(msg(), 's1', on)
    expect(on.dialog).toHaveBeenCalledWith({ kind: 'create', channelId: 'c1', source: msg() })
  })

  it('com tópico: vai até ele', () => {
    const topic = { id: 't1', name: 'x', message_count: 1, last_activity_at: '', archived: false, locked: false }
    openMessageTopic(msg({ topic }), 's1', on)
    expect(on.navigate).toHaveBeenCalledWith('/servers/s1/channels/c1/topicos/t1')
  })

  it('DM não tem tópico', () => {
    openMessageTopic(msg({ channel_id: null }), undefined, on)
    expect(on.dialog).not.toHaveBeenCalled()
  })
})
