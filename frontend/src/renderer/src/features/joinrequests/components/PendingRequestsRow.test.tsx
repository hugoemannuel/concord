import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'

vi.hoisted(() =>
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} })
)
vi.mock('../api/joinRequests', () => ({}))
// SSR lê o estado atual do zustand.
vi.spyOn(React, 'useSyncExternalStore').mockImplementation((_subscribe, getSnapshot) =>
  getSnapshot()
)

import { useAuthStore } from '../../auth/store/authStore'
import { useDismissedPendingStore } from '../store/dismissedPendingStore'
import { usePendingCountsStore } from '../store/pendingCountsStore'
import PendingRequestsRow from './PendingRequestsRow'

it('mostra os pedidos deste servidor e some sem nenhum', () => {
  usePendingCountsStore.setState({ counts: { s1: 3, s2: 1 } })
  expect(renderToStaticMarkup(<PendingRequestsRow serverId="s1" />)).toContain(
    '3 pedidos de entrada'
  )
  expect(renderToStaticMarkup(<PendingRequestsRow serverId="s2" />)).toContain(
    '1 pedido de entrada'
  )
  expect(renderToStaticMarkup(<PendingRequestsRow serverId="s3" />)).toBe('')
})

it('dispensada, some só para esta conta e volta com pedido novo', () => {
  const html = (): string => renderToStaticMarkup(<PendingRequestsRow serverId="s1" />)
  useAuthStore.setState({ user: { id: 'eu' } as never })
  usePendingCountsStore.setState({ counts: { s1: 3 } })
  expect(html()).toContain('Esconder até chegar pedido novo')

  useDismissedPendingStore.getState().dismiss('eu', 's1', 3)
  expect(html()).toBe('')

  usePendingCountsStore.setState({ counts: { s1: 4 } })
  expect(html()).toContain('4 pedidos de entrada')

  usePendingCountsStore.setState({ counts: { s1: 3 } })
  useAuthStore.setState({ user: { id: 'outra' } as never })
  expect(html()).toContain('3 pedidos de entrada')
})
