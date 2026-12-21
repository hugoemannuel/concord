import { useSearchStore } from '../../search/store/searchStore'
import { seeReminders } from '../api/agenda'
import type { Message } from '../../chat/api/messages'
import { useServersStore } from '../../servers/store/serversStore'
import { openReminder, prepareReminderTap } from './openReminder'

jest.mock('../api/agenda', () => ({ seeReminders: jest.fn().mockResolvedValue(undefined) }))

beforeEach(() => {
  jest.clearAllMocks()
  useSearchStore.getState().clearJump()
})

it('marca como visto e pede o pulo até a mensagem', () => {
  prepareReminderTap({ type: 'reminder', reminder_id: 'r1', channel_id: 'c1', message_id: 'm1' })
  expect(seeReminders).toHaveBeenCalledWith(['r1'])
  expect(useSearchStore.getState().pendingJump).toEqual({ room: 'channel:c1', messageId: 'm1' })
  prepareReminderTap({ type: 'reminder', reminder_id: 'r2', conversation_id: 'd1', message_id: 'm2' })
  expect(useSearchStore.getState().pendingJump).toEqual({ room: 'conversation:d1', messageId: 'm2' })
})

it('mensagem apagada só conta como visto; outro aviso não faz nada', () => {
  prepareReminderTap({ type: 'reminder', reminder_id: 'r1' })
  prepareReminderTap({ type: 'dm', conversation_id: 'd1', message_id: 'm1' })
  prepareReminderTap(undefined)
  expect(seeReminders).toHaveBeenCalledTimes(1)
  expect(useSearchStore.getState().pendingJump).toBeNull()
})

describe('openReminder', () => {
  const reminder = (topicParentId?: string) => ({
    id: 'r1',
    remind_at: '',
    state: 'ok' as const,
    message: { id: 'm1', channel_id: 'c1', content: 'oi' } as unknown as Message,
    origin: { server_id: 's1', channel_name: 'Raid', topic_parent_id: topicParentId }
  })

  it('canal comum abre o canal', async () => {
    const push = jest.fn()
    await openReminder(reminder(), push)
    expect(push.mock.calls.map(([route]) => route.pathname)).toEqual(['/canal/[channelId]'])
  })

  it('tópico abre o canal pai e, por cima, o tópico certo, com o pulo até a mensagem', async () => {
    useServersStore.setState({ channelsByServer: { s1: [{ id: 'pai', server_id: 's1', name: 'ideias', type: 'forum', created_by: 'u', created_at: '', updated_at: '' }] } })
    const push = jest.fn()
    await openReminder(reminder('pai'), push)
    expect(push.mock.calls.map(([route]) => [route.pathname, route.params.topicId ?? route.params.channelId])).toEqual([
      ['/forum/[channelId]', 'pai'],
      ['/topico/[topicId]', 'c1']
    ])
    expect(useSearchStore.getState().pendingJump).toEqual({ room: 'channel:c1', messageId: 'm1' })
  })
})
