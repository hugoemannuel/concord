import { showToast } from '../../../shared/store/toastStore'
import { fetchXpEvents } from '../api/xpEvents'
import type { XpEvent } from '../lib/xpEvents'
import { XP_EVENT_WS, useXpEventStore } from './xpEventStore'

jest.mock('../../../shared/store/toastStore', () => ({ showToast: jest.fn() }))
jest.mock('../api/xpEvents', () => ({ fetchXpEvents: jest.fn() }))

const ev = (over: Partial<XpEvent> = {}): XpEvent => ({ id: 1, kind: 'maratona', percent: 200, starts_at: '2026-10-08T03:00:00Z', ends_at: '2026-10-09T03:00:00Z', ...over })
const ws = (active: XpEvent | null, next: XpEvent | null = null): void => useXpEventStore.getState().handleWsEvent({ type: XP_EVENT_WS, payload: { active, next } })

describe('xpEventStore', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    useXpEventStore.setState({ active: null, next: null })
  })

  it('evento novo pelo aviso ao vivo: guarda e avisa uma vez', () => {
    ws(ev())
    ws(ev())
    expect(useXpEventStore.getState().active).toEqual(ev())
    expect(showToast).toHaveBeenCalledTimes(1)
    expect(showToast).toHaveBeenCalledWith('Maratona Salinha começou: 2x XP nas salas de voz')
  })

  it('o fim limpa sem aviso; outro tipo de evento é ignorado', () => {
    ws(ev())
    ws(null)
    useXpEventStore.getState().handleWsEvent({ type: 'level:update', payload: { active: ev() } })
    expect(useXpEventStore.getState().active).toBeNull()
    expect(showToast).toHaveBeenCalledTimes(1)
  })

  it('a busca (conexão aberta) guarda sem aviso; falhando, mantém o que tinha', async () => {
    jest.mocked(fetchXpEvents).mockResolvedValueOnce({ active: ev({ kind: 'feriado', percent: 300, holiday: 'Natal' }), next: ev({ id: 2 }) })
    await useXpEventStore.getState().load()
    expect(useXpEventStore.getState().active?.kind).toBe('feriado')
    expect(useXpEventStore.getState().next?.id).toBe(2)
    jest.mocked(fetchXpEvents).mockRejectedValueOnce(new Error('rede'))
    await useXpEventStore.getState().load()
    expect(useXpEventStore.getState().active?.kind).toBe('feriado')
    expect(showToast).not.toHaveBeenCalled()
  })

  it('só o próximo mudou pelo aviso ao vivo: guarda sem aviso', () => {
    ws(null, ev({ id: 3, kind: 'happy_hour' }))
    expect(useXpEventStore.getState().next?.id).toBe(3)
    expect(showToast).not.toHaveBeenCalled()
  })
})
