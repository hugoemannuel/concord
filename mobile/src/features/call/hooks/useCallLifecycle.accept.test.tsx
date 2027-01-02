import { renderHook } from '@testing-library/react-native'
import { act } from 'react'
import { resetCallStores, rig } from '../lib/callController.fakes'
import type { CallController } from '../lib/callController'
import { useIncomingCallStore } from '../store/incomingCallStore'

jest.mock('../lib/sounds/soundPlayer', () => ({ playSound: jest.fn() }))
const mockRuntime: { callController: CallController | null } = { callController: null }
jest.mock('../lib/callRuntime', () => ({
  get callController() {
    return mockRuntime.callController
  }
}))

import { useCallLifecycle } from './useCallLifecycle'

beforeEach(resetCallStores)

// Regressão (31/12/2026): com o controlador de verdade ligado ao ciclo de vida, a fase `connecting` já com o id da
// chamada fazia este hook pedir o token antes de o aceite sair. O servidor respondia 403 e a ligação caía.
it('atender uma DM: o aceite chega ao servidor antes do pedido do token', async () => {
  const order: string[] = []
  const { deps, controller } = rig()
  jest.mocked(deps.ws.send).mockImplementation((type) => void order.push(type))
  jest.mocked(deps.api.acceptCall).mockImplementation(async () => {
    await new Promise((resolve) => setTimeout(resolve, 5)) // a rede: dá tempo de o hook reagir à fase
    order.push('accept')
  })
  jest.mocked(deps.api.getCallToken).mockImplementation(async () => {
    order.push('token')
    return { token: 'tok' }
  })
  mockRuntime.callController = controller
  await renderHook(() => useCallLifecycle())

  await act(async () => {
    useIncomingCallStore.getState().ring({ callId: 'd9', conversationId: 'cv1', initiator: { id: 'u1', username: 'ana', display_name: 'Ana' } })
    await controller.acceptIncoming()
  })

  expect(order).toEqual(['accept', 'token', 'call:voice'])
})
