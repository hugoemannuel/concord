import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { UsageFeatureRow, UsageReportData } from '../api/usageReport'

vi.mock('../api/usageReport', () => ({ fetchUsageReport: vi.fn(() => new Promise(() => {})) }))

import UsageTab, { UsageTabBody } from './UsageTab'

const feature = (over: Partial<UsageFeatureRow>): UsageFeatureRow => ({
  key: 'gif',
  source: 'banco',
  limited: false,
  status: 'muito',
  people: 60,
  share: 60,
  times: 900,
  returned: null,
  ...over
})

const report: UsageReportData = {
  days: 7,
  through: '2026-12-25',
  signals_since: '2026-12-26',
  floor: 5,
  active: { day: { people: 40, before: null }, week: { people: 100, before: 80 }, month: { people: 150, before: null } },
  series: [
    { day: '2026-12-24', people: 38, week: 98, month: 149 },
    { day: '2026-12-25', people: 40, week: 100, month: 150 }
  ],
  signups: { people: 9, before: 4 },
  cohorts: [{ week: '2026-12-14', signups: 12, d1: 30, d7: null, d30: null }],
  platforms: [
    { value: 'windows', people: 70 },
    { value: 'linux', people: null }
  ],
  versions: [
    { value: '0.8.0', people: 60 },
    { value: 'outras', people: null }
  ],
  features: [
    feature({}),
    feature({ key: 'plaquinha', status: 'quase_nada', people: null, share: null, times: null }),
    feature({ key: 'castigo', status: 'ninguem', people: 0, share: 0, times: 0 }),
    feature({ key: 'overlay', status: 'contando', limited: true, people: null, share: null, times: null, since: '2026-12-26' }),
    feature({ key: 'volume_por_pessoa', source: 'nenhuma', status: 'nao_medida', people: null, share: null, times: null })
  ]
}

const text = (html: string): string => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')

describe('UsageTabBody', () => {
  it('separa muito usada, quase nunca, ninguém, contando e não medida', () => {
    const html = text(renderToStaticMarkup(<UsageTabBody state={{ status: 'ready', report }} onRetry={() => {}} />))
    const at = ['Muito usadas (1)', 'Quase nunca usadas (1)', 'Ninguém usou (1)', 'Começamos a contar agora (1)', 'Ainda não medimos (1)'].map(
      (title) => html.indexOf(title)
    )
    expect(at.every((i) => i > 0)).toBe(true)
    expect([...at].sort((a, b) => a - b)).toEqual(at)
    expect(html).toContain('Plaquinha menos de 5 pessoas')
    expect(html).toContain('Overlay no jogo contada desde 26/12 Só para alguns')
    expect(html).toContain('Linux menos de 5')
    expect(html).toContain('Em 7 dias 100 Antes: 80')
  })

  it('403 e erro', () => {
    expect(renderToStaticMarkup(<UsageTabBody state={{ status: 'forbidden' }} onRetry={() => {}} />)).toContain('Só para devs.')
    expect(renderToStaticMarkup(<UsageTabBody state={{ status: 'error' }} onRetry={() => {}} />)).toContain('Tentar de novo')
  })

  it('abre carregando', () => {
    expect(renderToStaticMarkup(<UsageTab days={7} />)).toContain('Carregando o uso')
  })
})
