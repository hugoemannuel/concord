import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as api from '../api/agenda'
import { useAgendaStore } from './agendaStore'

const reminder = (id: string): api.MessageReminder => ({ id, remind_at: '', state: 'ok' })
const scheduled = (id: string): api.ScheduledMessage => ({ id, content: 'oi', send_at: '', status: 'pending' })
const store = (): ReturnType<typeof useAgendaStore.getState> => useAgendaStore.getState()

describe('agendaStore', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    store().reset()
  })

  it('carrega as duas listas', async () => {
    vi.spyOn(api, 'listScheduled').mockResolvedValue([scheduled('s1')])
    vi.spyOn(api, 'listReminders').mockResolvedValue([reminder('r1')])
    await store().load()
    expect(store()).toMatchObject({ loaded: true, failed: false })
    expect(store().scheduled[0].id).toBe('s1')
    expect(store().reminders[0].id).toBe('r1')
  })

  it('falha marca o erro e tentar de novo limpa', async () => {
    vi.spyOn(api, 'listScheduled').mockRejectedValueOnce(new Error('rede')).mockResolvedValue([])
    vi.spyOn(api, 'listReminders').mockResolvedValue([])
    await store().load()
    expect(store()).toMatchObject({ loaded: false, failed: true })
    await store().load()
    expect(store()).toMatchObject({ loaded: true, failed: false })
  })

  it('resposta que chega depois de sair da conta não entra', async () => {
    let answer: (list: api.ScheduledMessage[]) => void = () => undefined
    vi.spyOn(api, 'listScheduled').mockReturnValue(new Promise((r) => (answer = r)))
    vi.spyOn(api, 'listReminders').mockResolvedValue([])
    const loading = store().load()
    store().reset()
    answer([scheduled('da outra conta')])
    await loading
    expect(store()).toMatchObject({ scheduled: [], loaded: false })
  })

  it('cada evento recarrega só a sua lista', async () => {
    const s = vi.spyOn(api, 'listScheduled').mockResolvedValue([])
    const r = vi.spyOn(api, 'listReminders').mockRejectedValue(new Error('rede'))
    store().handleWsEvent({ type: 'agenda:reminders' })
    store().handleWsEvent({ type: 'message:create' })
    expect([s.mock.calls.length, r.mock.calls.length]).toEqual([0, 1])
    store().handleWsEvent({ type: 'agenda:scheduled' })
    expect(s).toHaveBeenCalledTimes(1)
  })
})
