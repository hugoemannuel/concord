import type { Message } from '../../chat/api/messages'
import { routeForNotification } from '../../notifications/lib/notificationRoute'
import type { MessageReminder, ScheduledMessage } from '../api/agenda'
import { alertsToShow, originTitle, pendingAlerts, reminderBody, reminderData } from './agendaAlerts'

const reminder = (over: Partial<MessageReminder> = {}): MessageReminder => ({
  id: 'r1',
  remind_at: '',
  fired_at: '2026-12-21T12:00:00Z',
  state: 'ok',
  message: { id: 'm1', channel_id: 'c1', content: 'reunião às 10', author: { display_name: 'Caio' } } as unknown as Message,
  origin: { server_id: 's1', server_name: 'Salinha', channel_name: 'geral' },
  ...over
})
const failed: ScheduledMessage = { id: 's1', content: 'SEGREDO', send_at: '', status: 'failed', fail_reason: 'late' }
const none = new Set<string>()

describe('alertsToShow', () => {
  it('lembrete e falha, sem o texto da mensagem que não saiu', () => {
    const alerts = alertsToShow({ reminders: [reminder()], scheduled: [failed] }, 'online', none)
    expect(alerts.map((a) => a.notification.body)).toEqual(['Caio: reunião às 10', 'Não deu para enviar na hora marcada.'])
    expect(JSON.stringify(alerts)).not.toContain('SEGREDO')
  })

  it('em Não perturbe espera; o já mostrado ou visto não repete', () => {
    const lists = { reminders: [reminder()], scheduled: [] }
    expect(alertsToShow(lists, 'dnd', none)).toEqual([])
    const [alert] = alertsToShow(lists, undefined, none)
    expect(alertsToShow(lists, 'online', new Set([alert.key]))).toEqual([])
    expect(alertsToShow({ reminders: [reminder({ seen_at: 'x' })], scheduled: [] }, 'online', none)).toEqual([])
  })

  it('apagada ou sem acesso: diz isso, e o toque leva à agenda', () => {
    for (const state of ['deleted', 'no_access'] as const) {
      const [alert] = alertsToShow({ reminders: [reminder({ state, message: undefined })], scheduled: [] }, 'online', none)
      expect(alert.notification.body).toMatch(/apagada|não tem mais acesso/)
      expect(routeForNotification(alert.notification.data)).toEqual({ pathname: '/agenda' })
    }
  })
})

describe('rotas do toque', () => {
  it('canal, conversa e falha', () => {
    expect(routeForNotification(reminderData(reminder()))).toMatchObject({ pathname: '/canal/[channelId]', params: { channelId: 'c1', serverId: 's1', name: 'geral' } })
    const dm = reminder({
      message: { id: 'm2', conversation_id: 'd1', content: 'oi' } as unknown as Message,
      origin: { conversation_type: 'dm', dm_user: { id: 'u1', username: 'caio' } }
    })
    expect(routeForNotification(reminderData(dm))).toMatchObject({ pathname: '/dm/[conversationId]', params: { conversationId: 'd1', name: 'caio', type: 'dm' } })
    expect(routeForNotification({ type: 'scheduled_failed' })).toEqual({ pathname: '/agenda', params: { aba: 'agendadas' } })
  })
})

it('conta os avisos que faltam ver e nomeia a sala', () => {
  expect(pendingAlerts({ reminders: [reminder(), reminder({ fired_at: undefined })], scheduled: [failed] })).toBe(2)
  expect(originTitle(true, { channel_name: 'geral', server_name: 'Salinha' })).toBe('#geral · Salinha')
  expect(originTitle(false, { conversation_type: 'group' })).toBe('Grupo')
  expect(originTitle(false, {})).toBe('Mensagem direta')
})

it('usa o apelido de amigo na DM, e nunca em canal', () => {
  const caio = { id: 'u1', username: 'caio', display_name: 'Caio' }
  const apelidos = { u1: 'Primo' }
  const dm = reminder({ message: { id: 'm2', conversation_id: 'd1', content: 'oi', author: caio } as unknown as Message })
  const canal = reminder({ message: { id: 'm1', channel_id: 'c1', content: 'oi', author: caio } as unknown as Message })
  expect(originTitle(false, { conversation_type: 'dm', dm_user: caio }, apelidos)).toBe('Primo')
  expect(reminderBody(dm, apelidos)).toBe('Primo: oi')
  expect(reminderBody(canal, apelidos)).toBe('Caio: oi')
})
