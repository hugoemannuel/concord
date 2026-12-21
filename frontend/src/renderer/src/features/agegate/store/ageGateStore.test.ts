import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({ get: vi.fn(), confirm: vi.fn(), undo: vi.fn() }))
vi.mock('../api/ageGate', () => ({
  getAgeGate: api.get,
  confirmAgeGate: api.confirm,
  undoAgeGate: api.undo
}))

import { useAuthStore } from '../../auth/store/authStore'
import { AGE_GATE_EVENT } from '../lib/ageGate'
import { useAgeGateStore } from './ageGateStore'

const signIn = (id: string): void => {
  useAuthStore.setState({ user: { id } as never })
}
const store = (): ReturnType<typeof useAgeGateStore.getState> => useAgeGateStore.getState()

beforeEach(() => {
  vi.resetAllMocks()
  signIn('eu')
  useAgeGateStore.setState({ ownerId: null, state: null, failed: false })
})

describe('ageGateStore', () => {
  it('isAdult consulta uma vez e depois usa o que já sabe', async () => {
    api.get.mockResolvedValue({ status: 'confirmed' })
    expect(await store().isAdult()).toBe(true)
    expect(await store().isAdult()).toBe(true)
    expect(api.get).toHaveBeenCalledTimes(1)
  })

  it('consulta que falha não abre o canal nem apaga o que já sabia', async () => {
    api.get.mockRejectedValue(new Error('rede'))
    expect(await store().isAdult()).toBe(false)
    expect(store().failed).toBe(true)
    useAgeGateStore.setState({ ownerId: 'eu', state: { status: 'confirmed' } })
    await store().load()
    expect(store().state?.status).toBe('confirmed')
  })

  it('confirmar e desfazer guardam a resposta do servidor; a recusa sobe', async () => {
    api.confirm.mockResolvedValue({ status: 'confirmed' })
    await store().confirm()
    expect(store().state?.status).toBe('confirmed')
    api.undo.mockResolvedValue({ status: 'none' })
    await store().undo()
    expect(store().state?.status).toBe('none')
    api.confirm.mockRejectedValue(new Error('menor'))
    await expect(store().confirm()).rejects.toThrow('menor')
    expect(store().state?.status).toBe('none')
  })

  it('trocar de conta esquece a confirmação da outra, até a resposta atrasada', async () => {
    let answer: (v: unknown) => void = () => {}
    api.get.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
    const late = store().load()
    signIn('outra')
    answer({ status: 'confirmed' })
    await late
    expect(store().state).toBeNull()
    api.get.mockResolvedValue({ status: 'none' })
    expect(await store().isAdult()).toBe(false)
  })

  it('o evento do servidor vale na hora (confirmei em outro aparelho)', () => {
    store().handleWsEvent({ type: AGE_GATE_EVENT, payload: { status: 'confirmed' } } as never)
    expect(store().state?.status).toBe('confirmed')
  })
})
