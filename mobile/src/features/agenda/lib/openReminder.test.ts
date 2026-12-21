import { useSearchStore } from '../../search/store/searchStore'
import { seeReminders } from '../api/agenda'
import { prepareReminderTap } from './openReminder'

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
