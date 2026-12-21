import { describe, expect, it } from 'vitest'
import type { Message } from '../../chat/api/messages'
import type { MessageReminder, ScheduledMessage } from '../api/agenda'
import { alertsPath, alertsToShow, pendingAlerts, REMINDERS_PATH, SCHEDULED_PATH } from './alerts'

const reminder = (over: Partial<MessageReminder> = {}): MessageReminder => ({
  id: 'r1',
  message_id: 'm1',
  remind_at: '2026-12-21T12:00:00Z',
  fired_at: '2026-12-21T12:00:05Z',
  state: 'ok',
  message: { id: 'm1', content: 'reunião às 10', author: { display_name: 'Caio' } } as unknown as Message,
  ...over
})
const failed = (over: Partial<ScheduledMessage> = {}): ScheduledMessage => ({
  id: 's1',
  content: 'SEGREDO',
  send_at: '2026-12-21T12:00:00Z',
  status: 'failed',
  fail_reason: 'slowmode',
  ...over
})
const none = new Set<string>()

describe('alertsToShow', () => {
  it('lembrete que chegou na hora leva à mensagem', () => {
    const { alerts } = alertsToShow({ reminders: [reminder()], scheduled: [] }, 'online', none)
    expect(alerts[0].notification).toMatchObject({
      title: 'Lembrete',
      body: 'Caio: reunião às 10',
      route: '/lembrete/r1'
    })
  })

  it('apagada e sem acesso: diz isso, sem o conteúdo', () => {
    const reminders = [
      reminder({ id: 'a', state: 'deleted', message: undefined }),
      reminder({ id: 'b', state: 'no_access', message: undefined })
    ]
    const bodies = alertsToShow({ reminders, scheduled: [] }, 'online', none).alerts.map((a) => a.notification.body)
    expect(bodies[0]).toContain('foi apagada')
    expect(bodies[1]).toContain('não tem mais acesso')
  })

  it('a que não saiu diz o motivo, sem o texto dela', () => {
    const { alerts } = alertsToShow({ reminders: [], scheduled: [failed()] }, 'online', none)
    expect(alerts[0].notification.route).toBe(SCHEDULED_PATH)
    expect(alerts[0].notification.body).toContain('modo lento')
    expect(JSON.stringify(alerts)).not.toContain('SEGREDO')
  })

  it('em Não perturbe espera, e aparece depois', () => {
    const state = { reminders: [reminder()], scheduled: [failed()] }
    expect(alertsToShow(state, 'dnd', none)).toEqual({ alerts: [], keys: [] })
    expect(alertsToShow(state, 'online', none).alerts).toHaveLength(2)
  })

  it('o que já foi mostrado, visto ou ainda não chegou não aparece', () => {
    const state = {
      reminders: [reminder(), reminder({ id: 'r2', fired_at: undefined }), reminder({ id: 'r3', seen_at: 'x' })],
      scheduled: [failed({ status: 'pending' })]
    }
    const first = alertsToShow(state, 'online', none)
    expect(first.keys).toHaveLength(1)
    expect(alertsToShow(state, 'online', new Set(first.keys)).alerts).toEqual([])
    // Remarcado e avisado de novo: é outro aviso.
    const again = { ...state, reminders: [reminder({ fired_at: '2026-12-22T12:00:00Z' })] }
    expect(alertsToShow(again, 'online', new Set(first.keys)).alerts).toHaveLength(1)
  })

  it('muitos de uma vez viram um aviso só', () => {
    const reminders = ['a', 'b', 'c', 'd'].map((id) => reminder({ id }))
    const { alerts, keys } = alertsToShow({ reminders, scheduled: [] }, 'online', none)
    expect(alerts).toHaveLength(1)
    expect(alerts[0].notification.body).toBe('Você tem 4 avisos para ver.')
    expect(alerts[0].notification.route).toBe(REMINDERS_PATH)
    expect(keys).toHaveLength(4)
  })

  it('muitas falhas sem lembrete: o aviso fala delas e abre as agendadas', () => {
    const scheduled = ['a', 'b', 'c', 'd'].map((id) => failed({ id }))
    const [alert] = alertsToShow({ reminders: [], scheduled }, 'online', none).alerts
    expect(alert.notification).toMatchObject({
      title: 'Mensagens agendadas',
      body: '4 mensagens não foram enviadas.',
      route: SCHEDULED_PATH
    })
  })
})

describe('pendingAlerts', () => {
  it('soma os lembretes e as falhas que faltam ver', () => {
    expect(pendingAlerts({ reminders: [reminder(), reminder({ seen_at: 'x' })], scheduled: [failed()] })).toBe(2)
  })
})

describe('alertsPath', () => {
  it('abre a aba do que falta ver', () => {
    expect(alertsPath({ reminders: [reminder()], scheduled: [failed()] })).toBe(REMINDERS_PATH)
    expect(alertsPath({ reminders: [], scheduled: [failed()] })).toBe(SCHEDULED_PATH)
    expect(alertsPath({ reminders: [], scheduled: [] })).toBe('/favoritas')
  })
})
