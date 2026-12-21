import { beforeEach, describe, expect, it, vi } from 'vitest'

const toast = vi.hoisted(() => ({ info: vi.fn(), error: vi.fn() }))
vi.mock('../../../shared/store/toastStore', () => ({ showToast: toast }))

import {
  activityReducer,
  INITIAL_ACTIVITY_STATE,
  type ActivityState
} from '../lib/activityState'
import { createActivityEvents } from './activityEvents'

const raw = (over: Record<string, unknown> = {}): Record<string, unknown> => ({
  call_id: 'c1',
  activity_id: 'krunker',
  url: '',
  started_by: { id: 'ana', username: 'ana', display_name: 'Ana Souza' },
  ...over
})

let state: ActivityState
let inFlight: boolean
let nicknames: Record<string, string> | undefined

const send = (type: string, payload?: unknown): void =>
  createActivityEvents({
    shared: () => state.shared,
    pending: () => state.pending !== null,
    dispatch: (action) => {
      state = activityReducer(state, action)
    },
    meId: () => 'me',
    nicknames: () => nicknames,
    autoShare: {
      inFlight: () => inFlight,
      settled: () => {
        inFlight = false
      }
    }
  })({ type, payload })

describe('eventos da atividade da chamada', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    state = { ...INITIAL_ACTIVITY_STATE, callId: 'c1' }
    inFlight = false
    nicknames = undefined
  })

  it('avisa quem abriu, com o apelido que vale na chamada', () => {
    send('call:activity', raw())
    expect(toast.info).toHaveBeenLastCalledWith('Ana Souza abriu Krunker.io na chamada.')
    send('call:activity:stop', { call_id: 'c1', started_by: 'ana' })
    expect(state.shared).toBeNull()
    nicknames = { ana: 'Aninha' }
    send('call:activity', raw())
    expect(toast.info).toHaveBeenLastCalledWith('Aninha abriu Krunker.io na chamada.')
  })

  it('trocar o link não avisa de novo, nem a atividade que eu abri', () => {
    send('call:activity', raw())
    send('call:activity', raw({ url: 'https://krunker.io/?game=SP:abcde' }))
    expect(toast.info).toHaveBeenCalledTimes(1)
    send('call:activity', raw({ started_by: { id: 'me', username: 'eu', display_name: 'Eu' } }))
    expect(toast.info).toHaveBeenCalledTimes(1)
  })

  it('a minha sala capturada avisa só na primeira', () => {
    const mine = { started_by: { id: 'me', username: 'eu', display_name: 'Eu' } }
    send('call:activity', raw(mine))
    inFlight = true
    send('call:activity', raw({ ...mine, url: 'https://krunker.io/?game=SP:abcde' }))
    expect(inFlight).toBe(false)
    expect(toast.info).toHaveBeenLastCalledWith('Sala do jogo compartilhada com a chamada.')
    inFlight = true
    send('call:activity', raw({ ...mine, url: 'https://krunker.io/?game=SP:fghij' }))
    expect(toast.info).toHaveBeenCalledTimes(1)
  })

  it('quem está jogando mudou', () => {
    send('call:activity', raw())
    send('call:activity:players', { call_id: 'c1', activity_id: 'krunker', players: ['ana', 'bia'] })
    expect(state.shared?.players).toEqual(['ana', 'bia'])
  })

  it('erro: mostra o motivo; o da sala capturada fica calado', () => {
    send('call:activity:error', { message: 'Espere um pouco.' })
    expect(toast.error).toHaveBeenLastCalledWith('Espere um pouco.')
    send('call:activity:error')
    expect(toast.error).toHaveBeenLastCalledWith('Não foi possível abrir a atividade.')
    inFlight = true
    send('call:activity:error', { message: 'cooldown' })
    expect(toast.error).toHaveBeenCalledTimes(2)
    expect(inFlight).toBe(false)
  })

  it('ignora evento de outra coisa e de outra chamada', () => {
    send('call:join', raw())
    send('call:activity', raw({ call_id: 'outra' }))
    expect(state.shared).toBeNull()
    expect(toast.info).not.toHaveBeenCalled()
  })
})
