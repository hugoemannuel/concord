import { beforeEach, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => {
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} })
  return { fetch: vi.fn() }
})
vi.mock('../api/joinRequests', () => ({ fetchPendingCounts: h.fetch }))

import { useAuthStore } from '../../auth/store/authStore'
import { useDismissedPendingStore } from './dismissedPendingStore'
import { usePendingCountsStore } from './pendingCountsStore'

const { load } = usePendingCountsStore.getState()
const counts = (): Record<string, number> => usePendingCountsStore.getState().counts

beforeEach(() => usePendingCountsStore.setState({ counts: {} }))

it('a resposta atrasada não passa por cima da mais nova', async () => {
  let late = (_: Record<string, number>): void => {}
  h.fetch.mockReturnValueOnce(new Promise((r) => (late = r))).mockResolvedValueOnce({ s1: 2 })
  const first = load()
  await load()
  late({ s1: 1 })
  await first
  expect(counts()).toEqual({ s1: 2 })
})

it('a falha mantém o que já se sabia', async () => {
  usePendingCountsStore.setState({ counts: { s1: 3 } })
  h.fetch.mockRejectedValueOnce(new Error('404'))
  await load()
  expect(counts()).toEqual({ s1: 3 })
})

it('a leitura nova abaixa o aviso dispensado, para o próximo pedido aparecer', async () => {
  useAuthStore.setState({ user: { id: 'eu' } as never })
  useDismissedPendingStore.setState({ seen: { 'eu:s1': 3 } })
  h.fetch.mockResolvedValueOnce({ s1: 1 })
  await load()
  expect(useDismissedPendingStore.getState().seen).toEqual({ 'eu:s1': 1 })
})

it('reset limpa as contagens e descarta resposta em andamento', async () => {
  let late = (_: Record<string, number>): void => {}
  h.fetch.mockReturnValueOnce(new Promise((r) => (late = r)))
  usePendingCountsStore.setState({ counts: { s1: 3 } })
  const pending = load()
  usePendingCountsStore.getState().reset()
  expect(counts()).toEqual({})
  late({ s1: 5 })
  await pending
  expect(counts()).toEqual({})
})
