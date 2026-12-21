import { confirmAgeGate, getAgeGate, undoAgeGate } from '../api/ageGate'
import { useAgeGateStore } from './ageGateStore'

jest.mock('../api/ageGate', () => ({ getAgeGate: jest.fn(), confirmAgeGate: jest.fn(), undoAgeGate: jest.fn() }))

const store = () => useAgeGateStore.getState()

beforeEach(() => {
  jest.clearAllMocks()
  store().reset()
})

describe('ageGateStore', () => {
  it('guarda a resposta do servidor ao consultar, confirmar e desfazer', async () => {
    jest.mocked(getAgeGate).mockResolvedValue({ status: 'none' })
    await store().load()
    expect(store().state?.status).toBe('none')
    jest.mocked(confirmAgeGate).mockResolvedValue({ status: 'confirmed' })
    await store().confirm()
    expect(store().state?.status).toBe('confirmed')
    jest.mocked(undoAgeGate).mockResolvedValue({ status: 'none' })
    await store().undo()
    expect(store().state?.status).toBe('none')
  })

  it('consulta que falha não abre nada', async () => {
    jest.mocked(getAgeGate).mockRejectedValue(new Error('rede'))
    await store().load()
    expect(store()).toMatchObject({ state: null, failed: true })
  })

  it('sair da conta descarta a resposta atrasada', async () => {
    let answer: (v: { status: 'confirmed' }) => void = () => {}
    jest.mocked(getAgeGate).mockReturnValue(new Promise((resolve) => (answer = resolve)))
    const late = store().load()
    store().reset()
    answer({ status: 'confirmed' })
    await late
    expect(store().state).toBeNull()
  })
})
