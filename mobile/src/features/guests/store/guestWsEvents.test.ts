const mockLeave = jest.fn()
const mockLoad = jest.fn(() => Promise.resolve())
const mockToast = jest.fn()
jest.mock('../../auth/lib/secureTokens', () => ({ loadTokens: jest.fn(), saveTokens: jest.fn(), clearTokens: jest.fn() }))
jest.mock('../../call/lib/callRuntime', () => ({ callController: { leave: (...a: unknown[]) => mockLeave(...a) } }))
jest.mock('../../servers/store/serversStore', () => ({ useServersStore: { getState: () => ({ load: mockLoad }) } }))
jest.mock('../../../shared/store/toastStore', () => ({ showToast: (...a: unknown[]) => mockToast(...a) }))

import { useAuthStore } from '../../auth/store/authStore'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import { useGuestRosterStore } from './guestRosterStore'
import { useGuestSessionStore } from './guestSessionStore'
import { useGuestVisitsStore } from './guestVisitsStore'
import { handleGuestWsEvent } from './guestWsEvents'

const pass = {
  server_id: 's',
  server_name: 'BH RX',
  channel_id: 'c',
  channel_name: 'Sala',
  expires_at: '2099-01-01T00:00:00Z',
  can_speak: true,
  can_stream: false
}

const inCallOf = (serverId: string): void => useCallSessionStore.getState().begin({ callId: 'k', kind: 'channel', phase: 'active', serverId })

beforeEach(() => {
  jest.clearAllMocks()
  useAuthStore.setState({ status: 'signedIn' })
  useGuestVisitsStore.getState().reset()
  useGuestSessionStore.getState().clear()
  inCallOf('s')
})

describe('eventos de visitante com conta', () => {
  it('virar membro tira a visita sem sair da call e traz o servidor', () => {
    useGuestVisitsStore.getState().set([pass])
    handleGuestWsEvent({ type: 'guest:ended', payload: { server_id: 's', reason: 'member' } })
    expect(useGuestVisitsStore.getState().visits).toEqual([])
    expect(useGuestVisitsStore.getState().joined).toEqual(['s'])
    expect(mockLeave).not.toHaveBeenCalled()
    expect(mockToast).not.toHaveBeenCalled()
    expect(mockLoad).toHaveBeenCalled()
  })

  it('convidado de novo depois de ter saído do servidor: volta a ser visita', () => {
    useGuestVisitsStore.getState().becameMember('s')
    handleGuestWsEvent({ type: 'guest:pass', payload: pass })
    expect(useGuestVisitsStore.getState().joined).toEqual([])
    expect(useGuestVisitsStore.getState().visits).toEqual([pass])
  })

  it('guest:member tira o selo de visitante de quem virou membro', () => {
    useGuestRosterStore.getState().set(['u', 'v'])
    handleGuestWsEvent({ type: 'guest:member', payload: { call_id: 'c', server_id: 's', user_id: 'u' } })
    expect(useGuestRosterStore.getState().ids).toEqual(['v'])
  })

  it('entrar e mover atualizam a visita no trilho', () => {
    handleGuestWsEvent({ type: 'guest:pass', payload: pass })
    handleGuestWsEvent({ type: 'guest:pass', payload: { ...pass, channel_id: 'outra' } })
    expect(useGuestVisitsStore.getState().visits.map((v) => v.channel_id)).toEqual(['outra'])
  })

  it('o fim tira a visita, sai da call dela e avisa', () => {
    useGuestVisitsStore.getState().set([pass])
    handleGuestWsEvent({ type: 'guest:ended', payload: { server_id: 's', reason: 'expired' } })
    expect(useGuestVisitsStore.getState().visits).toEqual([])
    expect(mockLeave).toHaveBeenCalled()
    expect(mockToast).toHaveBeenCalledWith('Sua visita em BH RX terminou.')
    expect(useGuestSessionStore.getState().ended).toBeNull()
  })

  it('o fim de outra visita não derruba a call em que estou', () => {
    inCallOf('outro')
    useGuestVisitsStore.getState().set([pass])
    handleGuestWsEvent({ type: 'guest:ended', payload: { server_id: 's', reason: 'removed' } })
    expect(mockLeave).not.toHaveBeenCalled()
  })

  it('recusa vira aviso de erro, sem sair da call', () => {
    handleGuestWsEvent({ type: 'guest:refused', payload: { message: 'Não pode.' } })
    expect(mockToast).toHaveBeenCalledWith('Não pode.', 'error')
    expect(mockLeave).not.toHaveBeenCalled()
  })
})

describe('eventos de visitante sem conta', () => {
  beforeEach(() => {
    useAuthStore.setState({ status: 'guest' })
    useGuestSessionStore.getState().start('tok', pass)
  })

  it('canal novo e o fim vão para a tela do visitante', () => {
    handleGuestWsEvent({ type: 'guest:pass', payload: { ...pass, channel_name: 'Outra' } })
    expect(useGuestSessionStore.getState().pass?.channel_name).toBe('Outra')
    handleGuestWsEvent({ type: 'guest:ended', payload: { server_id: 's', reason: 'revoked' } })
    expect(useGuestSessionStore.getState().ended).toBe('revoked')
    expect(useGuestVisitsStore.getState().visits).toEqual([])
    expect(mockToast).not.toHaveBeenCalled()
  })

  it('quem saiu continua "saiu", mesmo com o aviso do servidor chegando depois', () => {
    useGuestSessionStore.getState().end('left')
    handleGuestWsEvent({ type: 'guest:ended', payload: { server_id: 's', reason: 'expired' } })
    expect(useGuestSessionStore.getState().ended).toBe('left')
  })
})
