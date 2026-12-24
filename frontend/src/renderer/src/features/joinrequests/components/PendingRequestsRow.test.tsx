import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'

vi.mock('../api/joinRequests', () => ({}))
// SSR lê o estado atual do zustand.
vi.spyOn(React, 'useSyncExternalStore').mockImplementation((_subscribe, getSnapshot) =>
  getSnapshot()
)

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
