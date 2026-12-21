import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  startCall: vi.fn(async () => ({ id: 'c1' })),
  ring: vi.fn(async () => ({ ringing: ['bia'] })),
  enter: vi.fn(async (_id: string, open: () => Promise<string>) => Boolean(await open())),
  join: vi.fn(async () => true),
  toggleCamera: vi.fn(async () => {}),
  clear: vi.fn(),
  incoming: null as { callId: string } | null,
  toast: { error: vi.fn(), info: vi.fn() }
}))
vi.mock('../api/calls', () => ({ startCall: mocks.startCall }))
vi.mock('../api/groupCalls', () => ({ ringGroupCall: mocks.ring }))
vi.mock('./callStore', () => ({
  getGroupSession: () => ({ enter: mocks.enter, join: mocks.join }),
  useCallStore: { getState: () => ({ toggleCamera: mocks.toggleCamera }) }
}))
vi.mock('./incomingCallStore', () => ({
  useIncomingCallStore: { getState: () => ({ call: mocks.incoming, clear: mocks.clear }) }
}))
vi.mock('../../../shared/store/toastStore', () => ({ showToast: mocks.toast }))

import { callAgain, joinGroupCall, startGroupCall } from './groupCallActions'

describe('ações da chamada em grupo', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.incoming = null
  })

  it('liga para o grupo; de vídeo, abre a câmera depois de entrar', async () => {
    await startGroupCall('g1')
    expect(mocks.startCall).toHaveBeenCalledWith({ type: 'group', conversation_id: 'g1' })
    expect(mocks.toggleCamera).not.toHaveBeenCalled()
    await startGroupCall('g1', true)
    expect(mocks.toggleCamera).toHaveBeenCalledTimes(1)
    mocks.enter.mockResolvedValueOnce(false)
    await startGroupCall('g1', true)
    expect(mocks.toggleCamera).toHaveBeenCalledTimes(1)
  })

  it('entrar pelo aviso com ela tocando para o toque; o de outra chamada continua', async () => {
    mocks.incoming = { callId: 'c1' }
    await joinGroupCall('g1', 'c1')
    expect(mocks.clear).toHaveBeenCalledTimes(1)
    expect(mocks.join).toHaveBeenCalledWith('g1', 'c1')
    mocks.incoming = { callId: 'outra' }
    await joinGroupCall('g1', 'c1')
    expect(mocks.clear).toHaveBeenCalledTimes(1)
  })

  it('chamar de novo: avisa quando não toca e quando passa do limite', async () => {
    await callAgain('c1', ['bia'])
    expect(mocks.toast.info).not.toHaveBeenCalled()
    mocks.ring.mockResolvedValueOnce({ ringing: [] })
    await callAgain('c1', ['bia'])
    expect(mocks.toast.info).toHaveBeenCalledWith('Não dá para chamar agora.')
    mocks.ring.mockRejectedValueOnce(new Error('Você já ligou várias vezes seguidas.'))
    await callAgain('c1', ['bia'])
    expect(mocks.toast.error).toHaveBeenCalledWith('Você já ligou várias vezes seguidas.')
  })
})
