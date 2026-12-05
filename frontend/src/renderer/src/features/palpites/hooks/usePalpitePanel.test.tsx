import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

// O callStore de verdade puxa o LiveKit e o áudio: aqui, só a call.
const call = vi.hoisted(() => ({ callId: 'c1' as string | null }))
vi.mock('../../call/store/callStore', () => {
  const useCallStore = (sel: (s: typeof call) => unknown): unknown => sel(call)
  useCallStore.getState = () => call
  return { useCallStore }
})
vi.mock('../../auth/store/authStore', () => ({
  useAuthStore: (sel: (s: { user: { id: string } }) => unknown) => sel({ user: { id: 'eu' } })
}))

import { usePalpitesStore } from '../store/palpitesStore'
import { usePalpitePanel } from './usePalpitePanel'

/**
 * renderToStaticMarkup lê os seletores no estado inicial do store (o
 * getServerSnapshot do zustand): o painel e o "ver os palpites" mudam nele.
 */
const initial = (over: { panelFor?: string | null; enabled?: boolean }): void => {
  Object.assign(usePalpitesStore.getInitialState(), over)
}

/** Se o painel da live está aberto, lido de um componente renderizado uma vez. */
function open(sharerId: string): boolean {
  let out = false
  function Probe(): null {
    out = usePalpitePanel(sharerId).open
    return null
  }
  renderToStaticMarkup(<Probe />)
  return out
}

beforeEach(() => {
  call.callId = 'c1'
  initial({ panelFor: 'mugis', enabled: true })
})

describe('usePalpitePanel', () => {
  it('aberto na live escolhida, com call', () => {
    expect(open('mugis')).toBe(true)
    expect(open('ana')).toBe(false)
  })

  it('sem call: fechado', () => {
    call.callId = null
    expect(open('mugis')).toBe(false)
  })

  it('palpitar e trocar a escolha do excesso vão para o palpite da live', () => {
    const p = { id: 'p1', call_id: 'c1', sharer_id: 'mugis', status: 'open', created_at: '' }
    Object.assign(usePalpitesStore.getInitialState(), { byCall: { c1: [p] } })
    const stake = vi.fn()
    const setExcess = vi.fn()
    const acceptCancel = vi.fn()
    const refuseCancel = vi.fn()
    usePalpitesStore.setState({ stake, setExcess, acceptCancel, refuseCancel })
    let actions: ReturnType<typeof usePalpitePanel>['actions'] | null = null
    function Probe(): null {
      actions = usePalpitePanel('mugis').actions
      return null
    }
    renderToStaticMarkup(<Probe />)
    actions!.onStake('a', 50, 'keep')
    actions!.onExcess('withdraw')
    actions!.onAcceptCancel()
    actions!.onRefuseCancel()
    expect(acceptCancel).toHaveBeenCalledWith('p1')
    expect(refuseCancel).toHaveBeenCalledWith('p1')
    expect(stake).toHaveBeenCalledWith('p1', 'a', 50, 'keep')
    expect(setExcess).toHaveBeenCalledWith('p1', 'withdraw')
    Object.assign(usePalpitesStore.getInitialState(), { byCall: {} })
  })

  it('fora da prévia do time (enabled false): nunca abre', () => {
    initial({ enabled: false })
    expect(open('mugis')).toBe(false)
  })
})
