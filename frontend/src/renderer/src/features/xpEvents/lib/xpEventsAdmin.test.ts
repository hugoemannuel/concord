import { describe, expect, it } from 'vitest'
import { ApiError } from '../../../shared/api/client'
import { toLocalInput } from '../../events/lib/eventTime'
import {
  adminXpErrorMessage,
  cleanDraftTitle,
  defaultDraft,
  draftFromEvent,
  durationPresets,
  eventOriginLabel,
  eventSignature,
  formatDuration,
  formatMinutes,
  historyStatusLabel,
  maxDurationMinutes,
  parseAdminXpOverview,
  percentOptions,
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
  it('limites, multiplicadores e presets de duração por tipo e origem', () => {
    expect(maxDurationMinutes('weekend', false)).toBe(2880)
    expect(maxDurationMinutes('weekend', true)).toBe(10080)
    expect(maxDurationMinutes('maratona', false)).toBe(1440)
    expect(maxDurationMinutes('maratona', true)).toBe(10080)
    expect(durationPresets('weekend', false)).toContain(2880)
    expect(durationPresets('maratona', false)).not.toContain(2880)
    expect(durationPresets('maratona', true)).toEqual(
      expect.arrayContaining([1440, 2880, 4320, 10080])
    )
    expect(percentOptions()).toEqual([
      { percent: 200, label: '2x' },
      { percent: 300, label: '3x' },
      { percent: 400, label: '4x' },
      { percent: 500, label: '5x' }
    ])
  })

  it('valida rascunho em modo agora e agendado, com título e multiplicador', () => {
    const now = Date.parse('2026-10-08T12:00:00Z')
    const base = defaultDraft(now)
    expect(validateDraft(base, true, now)).toBeNull()
    expect(
      validateDraft(
        { ...base, title: 'Lançamento do Salinha Oficial', percent: 300, minutes: 2880 },
        true,
        now
      )
    ).toBeNull()
    expect(validateDraft({ ...base, minutes: 0 }, true, now)).toContain('1 min')
    expect(validateDraft({ ...base, minutes: 10081 }, true, now)).toContain('7 d')
    expect(validateDraft({ ...base, kind: 'maratona', minutes: 2000 }, false, now)).toContain('1 d')
    expect(validateDraft({ ...base, kind: 'weekend', minutes: 2000 }, false, now)).toBeNull()
    expect(validateDraft({ ...base, title: 'a'.repeat(81) }, true, now)).toBe(
      'O título pode ter no máximo 80 caracteres.'
    )
    expect(validateDraft({ ...base, title: 'Linha 1\nLinha 2' }, true, now)).toBe(
      'O título não pode conter quebras de linha.'
    )
    expect(validateDraft({ ...base, percent: 250 }, true, now)).toBe(
      'Escolha um multiplicador válido.'
    )
    expect(validateDraft({ ...base, title: 'Custom' }, false, now)).toBe(
      'Eventos sorteados mantêm nome padrão e multiplicador 2x.'
    )
    expect(
      validateDraft(
        {
          ...base,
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
        { ...base, mode: 'schedule', kind: 'surpresa', startsAt: 'invalido', minutes: 60 },
        true,
        now
      )
    ).toBe('Informe uma data e hora válidas.')
  })

  it('draftFromEvent preserva título, multiplicador, horário local e duração em minutos', () => {
    const d = draftFromEvent(
      ev({
        kind: 'maratona',
        title: 'Lançamento',
        percent: 300,
        manual: true,
        ends_at: '2026-10-12T22:00:00Z'
      })
    )
    expect(d.mode).toBe('schedule')
    expect(d.kind).toBe('maratona')
    expect(d.title).toBe('Lançamento')
    expect(d.percent).toBe(300)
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

  it('parseAdminXpOverview descarta itens inválidos com segurança e limpa assinatura/título', () => {
    const parsed = parseAdminXpOverview({
      active: ev({ title: 'Lançamento', percent: 300, manual: true, status: 'active' }),
      upcoming: [ev(), { ...ev(), title: 42 }, { broken: true }],
      next_holiday: ev({ id: 0, kind: 'feriado', percent: 300, holiday: 'Natal' }),
      history: 'invalido'
    })
    expect(parsed.active?.title).toBe('Lançamento')
    expect(parsed.upcoming).toHaveLength(1)
    expect(parsed.next_holiday?.holiday).toBe('Natal')
    expect(parsed.history).toEqual([])
    expect(cleanDraftTitle('  Lançamento  ')).toBe('Lançamento')
    expect(cleanDraftTitle('   ')).toBeUndefined()
    expect(eventSignature(null)).toBe('')
    expect(eventSignature(ev({ title: 'A' }))).not.toBe(eventSignature(ev({ title: 'B' })))
  })

  it('adminXpErrorMessage traduz conflito 409 e erro genérico', () => {
    expect(adminXpErrorMessage(new ApiError(409, 'conflito'))).toBe(
      'A data escolhida coincide com um feriado ou outro evento.'
    )
    expect(adminXpErrorMessage(new ApiError(500, 'erro'))).toBe('Não foi possível salvar o evento.')
    expect(adminXpErrorMessage(new Error('rede'))).toBe('Não foi possível salvar o evento.')
  })
})
