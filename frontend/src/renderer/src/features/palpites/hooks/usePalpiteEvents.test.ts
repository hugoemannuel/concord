import { beforeEach, describe, expect, it, vi } from 'vitest'

const call = vi.hoisted(() => ({
  callId: 'c1' as string | null,
  participants: [{ id: 'ana', display_name: 'Ana' }]
}))
vi.mock('../../call/store/callStore', () => ({ useCallStore: { getState: () => call } }))
vi.mock('../../auth/store/authStore', () => ({
  useAuthStore: { getState: () => ({ user: { id: 'eu' } }) }
}))

import { useToastStore } from '../../../shared/store/toastStore'
import { PALPITE_UPDATE } from '../api/palpites'
import { usePalpitesStore } from '../store/palpitesStore'
import { onPalpiteEvent } from './usePalpiteEvents'

const event = {
  type: PALPITE_UPDATE,
  payload: {
    palpite: {
      id: 'p1',
      call_id: 'c1',
      sharer_id: 'ana',
      opener_id: 'ana',
      question: 'Ana ganha essa?',
      status: 'open',
      created_at: '2026-12-03T12:00:00Z',
      total_a: 0,
      total_b: 0
    }
  }
} as never

beforeEach(() => {
  useToastStore.setState({ toasts: [] })
  usePalpitesStore.setState({ byCall: {}, panelFor: null, enabled: true })
})

describe('onPalpiteEvent', () => {
  it('avisa o palpite novo antes de o store guardar, e só uma vez', () => {
    onPalpiteEvent(event)
    expect(useToastStore.getState().toasts.map((t) => t.message)).toEqual([
      'Ana abriu um palpite: Ana ganha essa?'
    ])
    expect(usePalpitesStore.getState().byCall.c1.map((p) => p.id)).toEqual(['p1'])
    // O mesmo palpite de novo (outro evento dele): já está na lista, não avisa.
    useToastStore.setState({ toasts: [] })
    onPalpiteEvent(event)
    expect(useToastStore.getState().toasts).toHaveLength(0)
  })
})
