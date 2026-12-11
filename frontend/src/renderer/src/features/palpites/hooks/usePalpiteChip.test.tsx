import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

// O callStore de verdade puxa o LiveKit e o áudio: aqui, só a call e o foco.
const call = vi.hoisted(() => ({
  callId: 'c1' as string | null,
  setFocusedScreenUser: vi.fn(),
  watchScreen: vi.fn()
}))
vi.mock('../../call/store/callStore', () => {
  const useCallStore = (sel: (s: typeof call) => unknown): unknown => sel(call)
  useCallStore.getState = () => call
  return { useCallStore }
})
vi.mock('../../auth/store/authStore', () => ({
  useAuthStore: (sel: (s: { user: { id: string } }) => unknown) => sel({ user: { id: 'eu' } })
}))

import { usePalpitesStore } from '../store/palpitesStore'
import { usePalpiteChip, type PalpiteChipState } from './usePalpiteChip'

describe('usePalpiteChip: pedido de cancelamento', () => {
  it('asked quando o palpite da live pergunta à pessoa', () => {
    call.callId = 'c1'
    usePalpitesStore.getInitialState().enabled = true
    const p = {
      id: 'p1',
      call_id: 'c1',
      sharer_id: 'mugis',
      status: 'locked',
      created_at: '',
      cancel_request: { by: 'caio', accepted: 0, needed: 1, mine: 'pending' }
    }
    Object.assign(usePalpitesStore.getInitialState(), { byCall: { c1: [p] } })
    expect(chip('mugis').asked).toBe(true)
    expect(chip('ana').asked).toBe(false)
    Object.assign(usePalpitesStore.getInitialState(), { byCall: {} })
  })
})

/**
 * renderToStaticMarkup lê os seletores no estado inicial do store (o
 * getServerSnapshot do zustand): "ver os palpites" muda nele.
 */
const setEnabled = (enabled: boolean): void => {
  usePalpitesStore.getInitialState().enabled = enabled
}

/** O estado do chip, lido de um componente renderizado uma vez. */
function chip(sharerId: string): PalpiteChipState {
  let out: PalpiteChipState | null = null
  function Probe(): null {
    out = usePalpiteChip(sharerId)
    return null
  }
  renderToStaticMarkup(<Probe />)
  return out!
}

// O togglePanel de verdade busca a lista; aqui ele só abre e fecha.
const togglePanel = vi.fn((_: string, sharerId: string) =>
  usePalpitesStore.setState((s) => ({ panelFor: s.panelFor === sharerId ? null : sharerId }))
)

beforeEach(() => {
  call.callId = 'c1'
  call.setFocusedScreenUser.mockReset()
  call.watchScreen.mockReset()
  togglePanel.mockClear()
  usePalpitesStore.setState({ panelFor: null, togglePanel })
  setEnabled(true)
})

describe('usePalpiteChip', () => {
  it('abrir o painel da minha live foca a minha tela', () => {
    chip('eu').toggle()
    expect(togglePanel).toHaveBeenCalledWith('c1', 'eu')
    expect(call.setFocusedScreenUser).toHaveBeenCalledWith('eu')
    expect(call.watchScreen).not.toHaveBeenCalled()
  })

  it('abrir o painel da live de outra pessoa assiste a ela', () => {
    chip('mugis').toggle()
    expect(call.watchScreen).toHaveBeenCalledWith('mugis')
    expect(call.setFocusedScreenUser).not.toHaveBeenCalled()
  })

  it('fechar o painel não mexe no foco', () => {
    usePalpitesStore.setState({ panelFor: 'mugis' })
    chip('mugis').toggle()
    expect(usePalpitesStore.getState().panelFor).toBeNull()
    expect(call.watchScreen).not.toHaveBeenCalled()
  })

  it('sem call: o chip some e não abre nada', () => {
    call.callId = null
    const state = chip('mugis')
    expect(state.visible).toBe(false)
    expect(state.active).toBe(false)
    state.toggle()
    expect(togglePanel).not.toHaveBeenCalled()
  })

  it('com call: visível', () => {
    expect(chip('mugis').visible).toBe(true)
  })

  it('fora da prévia do time (enabled false): o chip some e não abre nada', () => {
    setEnabled(false)
    const state = chip('mugis')
    expect(state.visible).toBe(false)
    state.toggle()
    expect(togglePanel).not.toHaveBeenCalled()
  })
})
