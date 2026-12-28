import { describe, expect, it } from 'vitest'
import { ApiError } from '../../../shared/api/client'
import { toLocalInput } from '../../events/lib/eventTime'
import {
  adminXpErrorMessage,
  defaultDraft,
  draftFromEvent,
  durationPresets,
  eventOriginLabel,
  formatDuration,
  formatMinutes,
  historyStatusLabel,
  maxDurationMinutes,
  parseAdminXpOverview,
  validateDraft,
  type AdminXpEvent
} from './xpEventsAdmin'

const ev = (over: Partial<AdminXpEvent> = {}): AdminXpEvent => ({
  id: 10,
  kind: 'happy_hour',
  percent: 200,
  starts_at: '2026-10-10T22:00:00Z',
  ends_at: '2026-10-11T01:00:00Z',
  manual: false,
  status: 'scheduled',
  ...over
})

describe('xpEventsAdmin', () => {
  it('limites e presets de duração por tipo e origem', () => {
    expect(maxDurationMinutes('weekend', false)).toBe(2880)
    expect(maxDurationMinutes('weekend', true)).toBe(1440)
    expect(maxDurationMinutes('maratona', false)).toBe(1440)
    expect(durationPresets('weekend', false)).toContain(2880)
    expect(durationPresets('weekend', true)).not.toContain(2880)
  })

  it('valida rascunho em modo agora e agendado', () => {
    const now = Date.parse('2026-10-08T12:00:00Z')
    expect(validateDraft(defaultDraft(now), true, now)).toBeNull()
    expect(
      validateDraft({ mode: 'now', kind: 'happy_hour', startsAt: '', minutes: 0 }, true, now)
    ).toContain('1 min')
    expect(
      validateDraft({ mode: 'now', kind: 'weekend', startsAt: '', minutes: 2000 }, true, now)
    ).toContain('1 d')
    expect(
      validateDraft({ mode: 'now', kind: 'weekend', startsAt: '', minutes: 2000 }, false, now)
    ).toBeNull()
    expect(
      validateDraft(
        {
          mode: 'schedule',
          kind: 'surpresa',
          startsAt: toLocalInput('2026-10-08T11:00:00Z'),
          minutes: 60
        },
        true,
        now
      )
    ).toBe('Escolha uma data e hora no futuro.')
    expect(
      validateDraft(
        { mode: 'schedule', kind: 'surpresa', startsAt: 'invalido', minutes: 60 },
        true,
        now
      )
    ).toBe('Informe uma data e hora válidas.')
  })

  it('draftFromEvent preserva horário local e duração em minutos', () => {
    const d = draftFromEvent(ev({ kind: 'weekend', ends_at: '2026-10-12T22:00:00Z' }))
    expect(d.mode).toBe('schedule')
    expect(d.kind).toBe('weekend')
    expect(d.minutes).toBe(2880)
    expect(d.startsAt).toBe(toLocalInput('2026-10-10T22:00:00Z'))
  })

  it('formata duração e rótulos de origem/situação', () => {
    expect(formatMinutes(30)).toBe('30 min')
    expect(formatMinutes(120)).toBe('2 h')
    expect(formatMinutes(150)).toBe('2 h 30 min')
    expect(formatMinutes(2880)).toBe('2 d')
    expect(formatMinutes(1560)).toBe('1 d 2 h')
    expect(formatDuration('2026-10-10T22:00:00Z', '2026-10-11T01:00:00Z')).toBe('3 h')
    expect(eventOriginLabel(ev({ kind: 'feriado', percent: 300 }))).toBe('Feriado (3x)')
    expect(eventOriginLabel(ev({ manual: true }))).toBe('Manual')
    expect(eventOriginLabel(ev({ manual: false }))).toBe('Sorteado')
    expect(historyStatusLabel(ev({ status: 'cancelled' }))).toBe('Cancelado')
    expect(historyStatusLabel(ev({ status: 'ended' }))).toBe('Encerrado')
  })

  it('parseAdminXpOverview descarta itens inválidos com segurança', () => {
    const parsed = parseAdminXpOverview({
      active: null,
      upcoming: [ev(), { broken: true }],
      next_holiday: ev({ id: 0, kind: 'feriado', percent: 300, holiday: 'Natal' }),
      history: 'invalido'
    })
    expect(parsed.active).toBeNull()
    expect(parsed.upcoming).toHaveLength(1)
    expect(parsed.next_holiday?.holiday).toBe('Natal')
    expect(parsed.history).toEqual([])
  })

  it('adminXpErrorMessage traduz conflito 409 e erro genérico', () => {
    expect(adminXpErrorMessage(new ApiError(409, 'conflito'))).toBe(
      'A data escolhida coincide com um feriado ou outro evento.'
    )
    expect(adminXpErrorMessage(new ApiError(500, 'erro'))).toBe('Não foi possível salvar o evento.')
    expect(adminXpErrorMessage(new Error('rede'))).toBe('Não foi possível salvar o evento.')
  })
})
