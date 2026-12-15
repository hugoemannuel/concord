import { beforeEach, describe, expect, it, vi } from 'vitest'

// O callStore de verdade puxa o LiveKit e o áudio: aqui, só a call e quem está nela.
const call = vi.hoisted(() => ({
  callId: 'c1' as string | null,
  participants: [
    { id: 'ana', display_name: 'Ana' },
    { id: 'mugis', display_name: 'Mugis' }
  ]
}))
vi.mock('../../call/store/callStore', () => ({ useCallStore: { getState: () => call } }))
vi.mock('../../auth/store/authStore', () => ({
  useAuthStore: { getState: () => ({ user: { id: 'eu' } }) }
}))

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

beforeEach(() => {
  call.callId = 'c1'
  useToastStore.setState({ toasts: [] })
  usePalpitesStore.setState({ byCall: {}, panelFor: null, enabled: true })
})

describe('announceOpened: o aviso de palpite aberto vira um toast', () => {
  it('palpite novo na minha call: toast com a pergunta e o botão que abre o painel da live', () => {
    announceOpened(update())
    const [toast] = useToastStore.getState().toasts
    expect(toast.type).toBe('info')
    expect(toast.message).toBe('Ana abriu um palpite na live de Mugis: Mugis ganha essa?')
    expect(toast.action?.label).toBe('Ver palpite')
    toast.action?.run()
    expect(usePalpitesStore.getState().panelFor).toBe('mugis')
  })

  it('palpite que já está na lista, outro evento ou evento sem palpite: nada', () => {
    usePalpitesStore.setState({ byCall: { c1: [palpite] } } as never)
    announceOpened(update())
    announceOpened({ type: 'palpite:pontos', payload: { points: 10 } })
    announceOpened({ type: PALPITE_UPDATE, payload: {} })
    expect(useToastStore.getState().toasts).toHaveLength(0)
  })

  it('fora da call do palpite: nada', () => {
    call.callId = null
    announceOpened(update())
    expect(useToastStore.getState().toasts).toHaveLength(0)
  })
})
