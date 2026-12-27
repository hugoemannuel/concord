import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({ getWelcome: vi.fn() }))
vi.mock('../api/boasVindas', () => api)

import type { WelcomeView } from '../api/boasVindas'
import { afterRules } from '../lib/afterRules'
import { rulesPendingIn, useBoasVindasStore } from './boasVindasStore'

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
  api.getWelcome.mockReset()
  useBoasVindasStore.getState().reset()
})

describe('boasVindasStore', () => {
  it('abre sozinha quando falta algo, e só uma vez por sessão depois de fechada', async () => {
    api.getWelcome.mockResolvedValue(view())
    await store().load('s1')
    expect(store().open).toEqual({ serverId: 's1', mode: 'entry' })
    expect(rulesPendingIn('s1')).toBe(true)
    store().close()
    await store().load('s1')
    expect(store().open).toBeNull()
  })

  it('sair da tela do servidor solta os anúncios, e elas voltam com a pessoa', async () => {
    api.getWelcome.mockResolvedValue(view())
    await store().load('s1')
    store().release('s2')
    expect(store().open).not.toBeNull()
    store().release('s1')
    expect(store().open).toBeNull()
    await store().load('s1')
    expect(store().open).toEqual({ serverId: 's1', mode: 'entry' })
  })

  it('quem já terminou não é incomodado', async () => {
    api.getWelcome.mockResolvedValue(view({ show: false, rules_pending: false, completed: true }))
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
    api.getWelcome.mockReturnValue(new Promise((resolve) => (answer = resolve)))
    const loading = store().load('s1')
    store().put('s1', view({ show: false, rules_pending: false }))
    answer(view())
    await loading
    expect(rulesPendingIn('s1')).toBe(false)
    expect(store().open).toBeNull()
  })

  it('o dono mudou: relê só o servidor que já li, e abre de novo se faltar algo', async () => {
    api.getWelcome.mockResolvedValue(view())
    await store().configChanged('s1')
    expect(api.getWelcome).not.toHaveBeenCalled()
    store().put('s1', view({ show: false, rules_pending: false }))
    useBoasVindasStore.setState({ dismissed: { s1: true }, visited: 's1' })
    await store().configChanged('s1')
    expect(store().open).toEqual({ serverId: 's1', mode: 'entry' })
  })

  it('afterRules: sem o aceite, abre as regras no lugar da ação', () => {
    const run = vi.fn()
    store().put('s1', view())
    afterRules('s1', run)
    expect(run).not.toHaveBeenCalled()
    expect(store().open?.serverId).toBe('s1')
    afterRules('s2', run)
    expect(run).toHaveBeenCalledTimes(1)
  })

  it('sem servidor não há pendência', () => {
    expect(rulesPendingIn(undefined)).toBe(false)
    store().close()
    expect(store().dismissed).toEqual({})
  })

  it('mudança num servidor que não é o aberto não abre tela por cima do outro', async () => {
    store().put('s1', view({ show: false }))
    useBoasVindasStore.setState({ visited: 's2' })
    api.getWelcome.mockResolvedValue(view())
    await store().configChanged('s1')
    expect(rulesPendingIn('s1')).toBe(true)
    expect(store().open).toBeNull()
  })

  it('tela esquecida aberta noutro servidor não segura a deste', async () => {
    store().openEntry('s1')
    api.getWelcome.mockResolvedValue(view())
    await store().load('s2')
    expect(store().open?.serverId).toBe('s2')
  })

  it('quem sai e volta vê de novo; sair da conta esquece tudo', async () => {
    api.getWelcome.mockResolvedValue(view())
    await store().load('s1')
    store().close()
    store().openEntry('s1')
    store().forget('s1')
    expect(store()).toMatchObject({ byServer: {}, dismissed: {}, open: null })
    await store().load('s1')
    expect(store().open?.serverId).toBe('s1')
    store().forget('s2')
    expect(store().open?.serverId).toBe('s1')
    store().reset()
    expect(store()).toMatchObject({ byServer: {}, visited: null, open: null, dismissed: {} })
  })
})
