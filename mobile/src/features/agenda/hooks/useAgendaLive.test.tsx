import { act, renderHook } from '@testing-library/react-native'
import type { WsEvent } from '../../../shared/api/ws'
import { useToastStore } from '../../../shared/store/toastStore'
import { useAuthStore } from '../../auth/store/authStore'
import type { ChosenStatus } from '../../friends/lib/presenceStatus'
import { presentInApp } from '../../notifications/lib/expoPush'
import { listReminders, listScheduled, type MessageReminder } from '../api/agenda'
import { useAgendaStore } from '../store/agendaStore'
import { useAgendaLive } from './useAgendaLive'

jest.mock('expo-secure-store')
jest.mock('../api/agenda')
jest.mock('../../notifications/lib/expoPush', () => ({ presentInApp: jest.fn().mockResolvedValue(undefined) }))
let mockHandler: (event: WsEvent) => void = () => {}
jest.mock('../../../shared/api/ws', () => ({ onWsEvent: jest.fn((l: (e: WsEvent) => void) => ((mockHandler = l), () => {})) }))
jest.mock('../../../shared/api/realtime', () => ({ onRealtimeReconnect: jest.fn(() => () => {}) }))

const fired = (id: string): MessageReminder => ({ id, remind_at: '', fired_at: '2026-12-21T12:00:00Z', state: 'deleted' })
const signIn = (status: ChosenStatus) => useAuthStore.setState({ user: { id: 'me', username: 'eu', display_name: 'Eu', email: 'e@x.co', status } })
const flush = () => act(async () => {})
const arrive = async (list: MessageReminder[]) => {
  jest.mocked(listReminders).mockResolvedValue(list)
  await act(async () => mockHandler({ type: 'agenda:reminders', payload: null }))
}

beforeEach(() => {
  jest.clearAllMocks()
  jest.mocked(listScheduled).mockResolvedValue([])
  jest.mocked(listReminders).mockResolvedValue([])
  useAgendaStore.getState().reset()
  useToastStore.setState({ current: null })
})

describe('useAgendaLive', () => {
  it('o que esperava ao abrir vira um aviso só; o que chega depois, notificação', async () => {
    signIn('online')
    jest.mocked(listReminders).mockResolvedValue([fired('a'), fired('b')])
    await renderHook(() => useAgendaLive())
    await flush()
    expect(useToastStore.getState().current?.text).toBe('Você tem 2 lembretes para ver.')
    expect(presentInApp).not.toHaveBeenCalled()
    await arrive([fired('a'), fired('b'), fired('c')])
    expect(presentInApp).toHaveBeenCalledTimes(1)
  })

  it('em Não perturbe segura e mostra ao sair dele', async () => {
    signIn('online')
    await renderHook(() => useAgendaLive())
    await flush()
    await act(async () => signIn('dnd'))
    await arrive([fired('a')])
    expect(presentInApp).not.toHaveBeenCalled()
    await act(async () => signIn('online'))
    expect(presentInApp).toHaveBeenCalledTimes(1)
  })

  it('sair da conta limpa a agenda', async () => {
    signIn('online')
    jest.mocked(listReminders).mockResolvedValue([fired('a')])
    await renderHook(() => useAgendaLive())
    await flush()
    await act(async () => useAuthStore.setState({ user: null }))
    expect(useAgendaStore.getState().reminders).toEqual([])
  })
})
