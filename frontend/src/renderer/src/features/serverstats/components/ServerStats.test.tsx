import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { ServerStats, StatDay } from '../api/serverStats'
import { ServerStatsBody } from './ServerStatsSection'
import { StatsReport } from './StatsReport'

vi.mock('../../servers/store/serverStore', () => ({ useServerStore: () => undefined }))

const day = (d: number, over: Partial<StatDay> = {}): StatDay => ({
  day: `2026-12-${d}`,
  messages: 10,
  active: 3,
  joins: 1,
  leaves: 0,
  voice_seconds: 3600,
  ...over
})

const total = { value: 10, previous: 5 }

const stats = (over: Partial<ServerStats> = {}): ServerStats => ({
  days: 7,
  from: '2026-12-14',
  to: '2026-12-20',
  since: '2026-12-01',
  min_people: 5,
  members: total,
  joins: total,
  leaves: total,
  messages: total,
  active: total,
  voice_seconds: total,
  series: [day(18, { leaves: null, voice_seconds: null }), day(19), day(20)],
  channels: [
    { id: 'c1', name: 'geral', type: 'text', people: 8, messages: 120, voice_seconds: 0 },
    { id: 'c2', name: 'Sala', type: 'voice', people: 6, messages: 2, voice_seconds: 7200 }
  ],
  hours: Array.from({ length: 24 }, (_, h) => (h === 21 ? 4 : null)),
  newcomers: { from: '2026-12-01', to: '2026-12-07', joined: 10, returned_pct: 60 },
  ...over
})

const html = (over: Partial<ServerStats> = {}): string => renderToStaticMarkup(<StatsReport stats={stats(over)} />)

describe('tela de estatísticas', () => {
  it('mostra números, gráficos, horários, canais e quem voltou', () => {
    const page = html()
    expect(page).toContain('Mensagens por dia')
    expect(page).toContain('Mais movimento às 21h: 4 pessoas ativas, em média.')
    expect(page).toContain('geral')
    expect(page).toContain('2 h')
    expect(page).toContain('Das 10 entradas entre 01/12 e 07/12')
  })

  it('os gráficos têm os mesmos números em tabela, com lacuna onde não contava', () => {
    const page = html()
    expect(page).toContain('Ver os dias em tabela')
    expect(page).toMatch(/18\/12<\/th><td>10<\/td><td>3<\/td><td>—<\/td><td>1<\/td><td>—<\/td>/)
    expect(page).toContain('Ver os horários em tabela')
    expect(page).toContain('<td>menos de 5 pessoas</td>')
  })

  it('servidor pequeno: explica por que não há canal, horário nem quem voltou', () => {
    const page = html({ channels: [], hours: Array.from({ length: 24 }, () => null), newcomers: null })
    expect(page).toContain('Um horário aparece quando pelo menos 5 pessoas')
    expect(page).toContain('pelo menos 5 pessoas participaram no período')
    expect(page).toContain('Ainda não dá para dizer neste período')
    expect(page).not.toContain('Ver os horários em tabela')
  })

  it('servidor novo: sem gráfico nem tabela, só os números e quando aparecem', () => {
    const page = html({ series: [] })
    expect(page).toContain('Ainda não há o que mostrar')
    expect(page).not.toContain('Dia a dia')
  })

  it('com um dia só, a tabela já vale e os gráficos esperam o segundo', () => {
    const page = html({ series: [day(20)] })
    expect(page).toContain('Os gráficos aparecem a partir do segundo dia.')
    expect(page).toContain('20/12')
  })

  it('carregando e erro', () => {
    const body = (status: 'loading' | 'error'): string =>
      renderToStaticMarkup(<ServerStatsBody state={{ status }} onRetry={() => {}} />)
    expect(body('loading')).toContain('Carregando as estatísticas')
    expect(body('error')).toContain('Tentar de novo')
  })
})
