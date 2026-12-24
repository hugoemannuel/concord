import { describe, expect, it, vi, type Mock } from 'vitest'
import { createPendingAuthorize, type PendingAuthorize } from './pendingAuthorize'

function setup(inCall: boolean): {
  state: { inCall: boolean }
  deps: { inCall: () => boolean; navigate: Mock; warn: Mock }
  pending: PendingAuthorize
} {
  const state = { inCall }
  const deps = {
    inCall: () => state.inCall,
    navigate: vi.fn(),
    warn: vi.fn()
  }
  return { state, deps, pending: createPendingAuthorize(deps) }
}

describe('createPendingAuthorize', () => {
  it('fora de chamada abre a página na hora', () => {
    const { deps, pending } = setup(false)
    pending.offer('/autorizar?client_id=abc')
    expect(deps.navigate).toHaveBeenCalledWith('/autorizar?client_id=abc')
    expect(deps.warn).not.toHaveBeenCalled()
  })

  it('em chamada avisa e só abre quando ela termina (abrir derrubaria a chamada)', () => {
    const { state, deps, pending } = setup(true)
    pending.offer('/autorizar?client_id=abc')
    expect(deps.navigate).not.toHaveBeenCalled()
    expect(deps.warn).toHaveBeenCalledOnce()
    pending.flush()
    expect(deps.navigate).not.toHaveBeenCalled()
    state.inCall = false
    pending.flush()
    pending.flush()
    expect(deps.navigate).toHaveBeenCalledOnce()
  })

  it('não abre nada que não seja a rota de autorizar', () => {
    const { deps, pending } = setup(false)
    pending.offer('//evil.com')
    pending.offer('/servers/1')
    pending.offer(null)
    pending.flush()
    expect(deps.navigate).not.toHaveBeenCalled()
  })
})
