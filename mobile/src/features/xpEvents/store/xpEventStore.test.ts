import { showToast } from '../../../shared/store/toastStore'
import { fetchActiveXpEvent } from '../api/xpEvents'
import type { XpEvent } from '../lib/xpEvents'
import { XP_EVENT_WS, useXpEventStore } from './xpEventStore'

jest.mock('../../../shared/store/toastStore', () => ({ showToast: jest.fn() }))
jest.mock('../api/xpEvents', () => ({ fetchActiveXpEvent: jest.fn() }))

const ev = (over: Partial<XpEvent> = {}): XpEvent => ({ id: 1, kind: 'maratona', percent: 200, starts_at: '2026-10-08T03:00:00Z', ends_at: '2026-10-09T03:00:00Z', ...over })
const ws = (active: XpEvent | null): void => useXpEventStore.getState().handleWsEvent({ type: XP_EVENT_WS, payload: { active } })

describe('xpEventStore', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    useXpEventStore.setState({ active: null })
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
    jest.mocked(fetchActiveXpEvent).mockResolvedValueOnce(ev({ kind: 'feriado', percent: 300, holiday: 'Natal' }))
    await useXpEventStore.getState().load()
    expect(useXpEventStore.getState().active?.kind).toBe('feriado')
    jest.mocked(fetchActiveXpEvent).mockRejectedValueOnce(new Error('rede'))
    await useXpEventStore.getState().load()
    expect(useXpEventStore.getState().active?.kind).toBe('feriado')
    expect(showToast).not.toHaveBeenCalled()
  })
})
