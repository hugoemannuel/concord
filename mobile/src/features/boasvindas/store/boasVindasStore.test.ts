jest.mock('../api/boasVindas', () => ({ getWelcome: jest.fn() }))

import { getWelcome, type WelcomeView } from '../api/boasVindas'
import { rulesPendingIn, useBoasVindasStore } from './boasVindasStore'

const mockGet = getWelcome as jest.Mock

const view = (over: Partial<WelcomeView> = {}): WelcomeView => ({
  enabled: true,
  show: true,
  rules_pending: true,
  completed: false,
  message: '',
  channel_ids: [],
  rules: ['r'],
  rules_version: 1,
  questions: [],
  answers: {},
  ...over
})
const store = (): ReturnType<typeof useBoasVindasStore.getState> => useBoasVindasStore.getState()

beforeEach(() => {
  mockGet.mockReset()
  useBoasVindasStore.setState({ byServer: {}, open: null, dismissed: {} })
})

describe('boasVindasStore', () => {
  it('abre sozinha quando falta algo, e só uma vez por sessão depois de fechada', async () => {
    mockGet.mockResolvedValue(view())
    await store().load('s1')
    expect(store().open).toEqual({ serverId: 's1', mode: 'entry' })
    expect(rulesPendingIn('s1')).toBe(true)
    store().close()
    await store().load('s1')
    expect(store().open).toBeNull()
  })

  it('quem já terminou não é incomodado', async () => {
    mockGet.mockResolvedValue(view({ show: false, rules_pending: false, completed: true }))
    await store().load('s1')
    expect(store().open).toBeNull()
    store().openReview('s1')
    expect(store().open).toEqual({ serverId: 's1', mode: 'review' })
  })

  it('rever com o aceite pendente vira a entrada', async () => {
    store().put('s1', view())
    store().openReview('s1')
    expect(store().open?.mode).toBe('entry')
  })

  it('resposta atrasada não apaga a mais nova', async () => {
    let answer: (v: WelcomeView) => void = () => {}
    mockGet.mockReturnValue(new Promise((resolve) => (answer = resolve)))
    const loading = store().load('s1')
    store().put('s1', view({ show: false, rules_pending: false }))
    answer(view())
    await loading
    expect(rulesPendingIn('s1')).toBe(false)
    expect(store().open).toBeNull()
  })

  it('o dono mudou: relê só o servidor que já li, e abre de novo se faltar algo', async () => {
    mockGet.mockResolvedValue(view())
    await store().configChanged('s1')
    expect(mockGet).not.toHaveBeenCalled()
    store().put('s1', view({ show: false, rules_pending: false }))
    useBoasVindasStore.setState({ dismissed: { s1: true } })
    await store().configChanged('s1')
    expect(store().open).toEqual({ serverId: 's1', mode: 'entry' })
  })

  it('sem servidor não há pendência', () => {
    expect(rulesPendingIn(undefined)).toBe(false)
    store().close()
    expect(store().dismissed).toEqual({})
  })

  it('sair da conta esquece tudo', () => {
    store().put('s1', view())
    store().openEntry('s1')
    store().reset()
    expect(store()).toMatchObject({ byServer: {}, open: null, dismissed: {} })
  })
})
