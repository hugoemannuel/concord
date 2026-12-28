jest.mock('../api/palpites', () => ({ ...jest.requireActual('../api/palpites'), fetchPalpites: jest.fn(async () => ({ enabled: false, palpites: [] })), fetchPoints: jest.fn(async () => ({ enabled: true })) }))

import { useAuthStore } from '../../auth/store/authStore'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import { useParticipantsStore } from '../../call/store/participantsStore'
import { useToastStore } from '../../../shared/store/toastStore'
import { PALPITE_UPDATE } from '../api/palpites'
import { announceOpened } from './palpitesAviso'
import { usePalpitesStore } from './palpitesStore'

const palpite = {
  id: 'p1',
  call_id: 'c1',
  sharer_id: 'mugis',
  opener_id: 'ana',
  question: 'Mugis ganha essa?',
  status: 'open',
  total_a: 0,
  total_b: 0
}

const update = (p: object = palpite): { type: string; payload: unknown } => ({
  type: PALPITE_UPDATE,
  payload: { palpite: p }
})

const inCall = (callId: string | null): void => useCallSessionStore.setState({ callId })
const toast = (): ReturnType<typeof useToastStore.getState>['current'] => useToastStore.getState().current

beforeEach(() => {
  inCall('c1')
  useAuthStore.setState({ user: { id: 'eu', username: 'eu', display_name: 'Eu', email: 'e@e.co' } })
  useParticipantsStore.setState({
    people: [
      { id: 'ana', username: 'ana', display_name: 'Ana' },
      { id: 'mugis', username: 'mugis', display_name: 'Mugis' }
    ]
  })
  useToastStore.setState({ current: null })
  usePalpitesStore.setState({ byCall: {}, panelFor: null, enabled: true })
})

describe('announceOpened: o aviso de palpite aberto vira um toast', () => {
  it('palpite novo na minha call: toast com a pergunta e o botão que abre o painel da live', () => {
    announceOpened(update())
    expect(toast()?.tone).toBe('info')
    expect(toast()?.text).toBe('Ana abriu um palpite na live de Mugis: Mugis ganha essa?')
    expect(toast()?.action?.label).toBe('Ver palpite')
    toast()?.action?.run()
    expect(usePalpitesStore.getState().panelFor).toBe('mugis')
  })

  it('palpite que já está na lista, outro evento ou evento sem palpite: nada', () => {
    usePalpitesStore.setState({ byCall: { c1: [palpite] } } as never)
    announceOpened(update())
    announceOpened({ type: 'palpite:pontos', payload: { points: 10 } })
    announceOpened({ type: PALPITE_UPDATE, payload: {} })
    expect(toast()).toBeNull()
  })

  it('fora da call do palpite: nada', () => {
    inCall(null)
    announceOpened(update())
    expect(toast()).toBeNull()
  })
})
