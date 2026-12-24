import { beforeEach, expect, it, vi } from 'vitest'

const saved = vi.hoisted(() => {
  const data = new Map<string, string>()
  const localStorage = {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => data.set(k, v),
    removeItem: (k: string) => data.delete(k)
  }
  vi.stubGlobal('window', { localStorage })
  return data
})

import { useDismissedPendingStore } from './dismissedPendingStore'

const store = useDismissedPendingStore.getState()
const seen = (): Record<string, number> => useDismissedPendingStore.getState().seen

beforeEach(() => useDismissedPendingStore.setState({ seen: {} }))

it('dispensar vale só para a conta e o servidor, e fica guardado no aparelho', () => {
  store.dismiss('eu', 's1', 3)
  expect(seen()).toEqual({ 'eu:s1': 3 })
  expect(saved.get('concord-dismissed-join-requests')).toContain('"eu:s1":3')
})

it('pedido respondido abaixa o que já foi visto; sem pedidos, esquece', () => {
  useDismissedPendingStore.setState({ seen: { 'eu:s1': 3, 'eu:s2': 1, 'outra:s1': 5 } })
  store.settle('eu', { s1: 2 })
  expect(seen()).toEqual({ 'eu:s1': 2, 'outra:s1': 5 })
})

it('pedido novo não aumenta o que já foi visto', () => {
  store.dismiss('eu', 's1', 3)
  store.settle('eu', { s1: 4 })
  expect(seen()).toEqual({ 'eu:s1': 3 })
})
