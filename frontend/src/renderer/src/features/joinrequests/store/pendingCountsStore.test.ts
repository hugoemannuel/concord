import { beforeEach, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ fetch: vi.fn() }))
vi.mock('../api/joinRequests', () => ({ fetchPendingCounts: h.fetch }))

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
