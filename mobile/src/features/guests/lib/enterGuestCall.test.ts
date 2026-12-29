const mockJoin = jest.fn()
jest.mock('../../call/lib/callRuntime', () => ({ callController: { joinChannel: (...a: unknown[]) => mockJoin(...a) } }))

import { useCallNoticeStore } from '../../call/store/callNoticeStore'
import { useKnockStore } from '../../call/store/knockStore'
import { enterGuestCall } from './enterGuestCall'

const pass = { server_id: 's', channel_id: 'c', channel_name: 'Sala' }

beforeEach(() => {
  mockJoin.mockReset().mockResolvedValue(undefined)
  useKnockStore.getState().clearMine()
  useCallNoticeStore.getState().dismiss()
})

it('entra no canal do convite', async () => {
  await enterGuestCall(pass)
  expect(mockJoin).toHaveBeenCalledWith({ id: 'c', name: 'Sala', serverId: 's' })
  expect(useCallNoticeStore.getState().message).toBeNull()
})

it('sala trancada: visitante não pede para entrar, só vê o aviso', async () => {
  mockJoin.mockImplementation(async () => useKnockStore.getState().offer({ channelId: 'c', serverId: 's', name: 'Sala' }))
  await enterGuestCall(pass)
  expect(useKnockStore.getState().mine).toBeNull()
  expect(useCallNoticeStore.getState().message).toMatch(/trancada/)
})
