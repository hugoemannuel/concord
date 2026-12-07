import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { XpEvent } from '../lib/xpEvents'

const toast = vi.hoisted(() => ({ info: vi.fn() }))
vi.mock('../../../shared/store/toastStore', () => ({ showToast: toast }))
const api = vi.hoisted(() => ({ fetchActiveXpEvent: vi.fn() }))
vi.mock('../api/xpEvents', () => api)

import { XP_EVENT_WS, useXpEventStore } from './xpEventStore'

const ev = (over: Partial<XpEvent> = {}): XpEvent => ({
  id: 1,
  kind: 'maratona',
  percent: 200,
  starts_at: '2026-10-08T03:00:00Z',
  ends_at: '2026-10-09T03:00:00Z',
  ...over
})

const ws = (active: XpEvent | null): void =>
  useXpEventStore.getState().handleWsEvent({ type: XP_EVENT_WS, payload: { active } })

describe('xpEventStore', () => {
  beforeEach(() => {
    useXpEventStore.setState({ active: null })
    toast.info.mockReset()
    api.fetchActiveXpEvent.mockReset()
  })

  it('evento novo pelo WS: guarda e avisa uma vez', () => {
    ws(ev())
    ws(ev())
    expect(useXpEventStore.getState().active).toEqual(ev())
    expect(toast.info).toHaveBeenCalledTimes(1)
    expect(toast.info).toHaveBeenCalledWith(
      'Maratona Salinha começou: 2x XP nas salas de voz',
      8000
    )
  })

  it('fim pelo WS limpa sem aviso', () => {
    ws(ev())
    ws(null)
    expect(useXpEventStore.getState().active).toBeNull()
    expect(toast.info).toHaveBeenCalledTimes(1)
  })

  it('o GET (conexão aberta) guarda sem aviso', async () => {
    api.fetchActiveXpEvent.mockResolvedValue(
      ev({ kind: 'feriado', percent: 300, holiday: 'Natal' })
    )
    await useXpEventStore.getState().load()
    expect(useXpEventStore.getState().active?.kind).toBe('feriado')
    expect(toast.info).not.toHaveBeenCalled()
  })

  it('GET falhando mantém o que tinha', async () => {
    useXpEventStore.setState({ active: ev() })
    api.fetchActiveXpEvent.mockRejectedValue(new Error('rede'))
    await useXpEventStore.getState().load()
    expect(useXpEventStore.getState().active).toEqual(ev())
  })

  it('ignora outros eventos', () => {
    useXpEventStore.getState().handleWsEvent({ type: 'level:up', payload: { active: ev() } })
    expect(useXpEventStore.getState().active).toBeNull()
  })
})
