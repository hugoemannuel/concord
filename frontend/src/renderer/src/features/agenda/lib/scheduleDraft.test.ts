import { describe, expect, it } from 'vitest'
import { ApiError } from '../../../shared/api/client'
import { failText, reminderErrorText, scheduleErrorText } from './agendaText'
import { scheduleBlock, scheduleRequest } from './scheduleDraft'

const at = new Date('2026-12-22T12:00:00Z')

describe('scheduleRequest', () => {
  it('canal com resposta e cargos, com o horário em UTC', () => {
    const draft = { room: 'channel:c1', text: ' oi ', hasFiles: false, replyToId: 'm1', mentionRoleIds: ['r1'] }
    expect(scheduleRequest(draft, at)).toEqual({
      channel_id: 'c1',
      content: 'oi',
      reply_to_id: 'm1',
      mention_role_ids: ['r1'],
      send_at: '2026-12-22T12:00:00.000Z'
    })
  })

  it('conversa, sem mandar campo vazio', () => {
    const draft = { room: 'conversation:d1', text: 'oi', hasFiles: false, replyToId: null, mentionRoleIds: [] }
    expect(Object.keys(scheduleRequest(draft, at))).toEqual(['conversation_id', 'content', 'send_at'])
  })
})

describe('scheduleBlock', () => {
  it('arquivo e /tts não podem; texto e comando do Maestro, sim', () => {
    expect(scheduleBlock({ text: 'oi', hasFiles: true })).toContain('24 horas')
    expect(scheduleBlock({ text: '/tts oi', hasFiles: false })).toBe('O /tts não pode ser agendado.')
    expect(scheduleBlock({ text: 'oi', hasFiles: false })).toBeNull()
    expect(scheduleBlock({ text: '/play x', hasFiles: false })).toBeNull()
  })
})

describe('textos de erro', () => {
  const api = (code: string): ApiError => new ApiError(400, 'x', code)

  it('traduz o código do servidor e cai no texto geral', () => {
    expect(scheduleErrorText(api('agenda_full'), 'geral')).toContain('25 mensagens')
    expect(scheduleErrorText(api('not_found'), 'geral')).toBe('Essa mensagem não está mais agendada.')
    expect(scheduleErrorText(api('dm_closed'), 'geral')).toContain('nessa conversa')
    expect(scheduleErrorText(api('outro'), 'geral')).toBe('geral')
    expect(scheduleErrorText(new Error('rede'), 'geral')).toBe('geral')
    expect(reminderErrorText(api('agenda_full'), 'geral')).toContain('100 lembretes')
  })

  it('motivo desconhecido tem um texto', () => {
    expect(failText('novo')).toBe('Não deu para enviar.')
    expect(failText(undefined)).toBe('Não deu para enviar.')
  })
})
