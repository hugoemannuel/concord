import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({ canJoinChannel: vi.fn() }))
vi.mock('../api/calls', () => api)
const sounds = vi.hoisted(() => ({ playSound: vi.fn() }))
vi.mock('../lib/sounds', () => sounds)

import { ApiError } from '../../../shared/api/client'
import { CallLockedError } from '../lib/callTypes'
import type { CallState } from './callStore'
import { createJoinVoiceChannel } from './joinVoiceChannel'

interface Rig {
  state: CallState
  set: ReturnType<typeof vi.fn>
  knock: ReturnType<typeof vi.fn>
  join: (channelId: string) => Promise<void>
}

function setup(over: Partial<CallState> = {}): Rig {
  const state = {
    status: 'idle',
    type: null,
    channelId: null,
    serverCalls: {},
    endCall: vi.fn(),
    requestJoin: vi.fn(),
    startChannelCall: vi.fn().mockResolvedValue(undefined),
    ...over
  } as unknown as CallState
  const knock = vi.fn()
  const set = vi.fn()
  return { state, set, knock, join: createJoinVoiceChannel({ get: () => state, set, knock }) }
}

const inOther = { status: 'active', type: 'channel', channelId: 'a' } as const

beforeEach(() => {
  vi.clearAllMocks()
  api.canJoinChannel.mockResolvedValue(undefined)
})

describe('entrar num canal de voz', () => {
  it('fora de call: entra direto, sem perguntar antes', async () => {
    const { join, state } = setup()
    await join('b')
    expect(state.startChannelCall).toHaveBeenCalledWith('b')
    expect(api.canJoinChannel).not.toHaveBeenCalled()
  })

  it('já no canal: não faz nada', async () => {
    const { join, state } = setup({ ...inOther, channelId: 'b' })
    await join('b')
    expect(state.startChannelCall).not.toHaveBeenCalled()
  })

  it('trocar de canal: sai do atual depois de o servidor aceitar', async () => {
    const { join, state } = setup(inOther)
    await join('b')
    expect(api.canJoinChannel).toHaveBeenCalledWith('b')
    expect(state.endCall).toHaveBeenCalled()
    expect(state.startChannelCall).toHaveBeenCalledWith('b')
  })

  it.each([
    ['channel_full', 'Esse canal está cheio.'],
    ['age_restricted', 'maiores de 18 anos']
  ])('recusado (%s): continua na call em que estava', async (code, text) => {
    api.canJoinChannel.mockRejectedValue(new ApiError(400, 'x', code))
    const { join, state } = setup(inOther)
    await expect(join('b')).rejects.toThrow(text)
    expect(state.endCall).not.toHaveBeenCalled()
    expect(state.startChannelCall).not.toHaveBeenCalled()
  })

  it('servidor antigo ou sem rede na pergunta: tenta entrar como antes', async () => {
    api.canJoinChannel.mockRejectedValue(new ApiError(404, 'not found'))
    const { join, state } = setup(inOther)
    await join('b')
    expect(state.startChannelCall).toHaveBeenCalledWith('b')
  })

  it('em chamada de DM: não troca', async () => {
    const { join, state } = setup({ status: 'active', type: 'dm' })
    await expect(join('b')).rejects.toThrow('Você já está em uma chamada.')
    expect(state.endCall).not.toHaveBeenCalled()
  })

  it('sala trancada: bate na porta (sabendo antes ou pela resposta)', async () => {
    const known = setup({ serverCalls: { b: { call: { locked: true } } } } as never)
    await known.join('b')
    expect(known.state.requestJoin).toHaveBeenCalledWith('b')

    const late = setup({ startChannelCall: vi.fn().mockRejectedValue(new CallLockedError('call-1')) })
    await late.join('b')
    expect(late.set).toHaveBeenCalledWith({ knock: { channelId: 'b', callId: 'call-1', status: 'pending' } })
    expect(late.knock).toHaveBeenCalledWith('call-1')

    const noCall = setup({ startChannelCall: vi.fn().mockRejectedValue(new CallLockedError(null)) })
    await noCall.join('b')
    expect(noCall.knock).not.toHaveBeenCalled()
  })

  it('outro erro sobe', async () => {
    const { join } = setup({ startChannelCall: vi.fn().mockRejectedValue(new Error('boom')) })
    await expect(join('b')).rejects.toThrow('boom')
  })
})
