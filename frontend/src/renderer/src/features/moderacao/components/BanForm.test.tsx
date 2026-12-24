import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReportItem } from '../../reports/api/reports'
import type { ReportCase } from '../api/moderacao'

const h = vi.hoisted(() => ({ state: { data: null as unknown, failed: false } }))
vi.mock('../hooks/useReportCase', () => ({ useReportCase: () => h.state }))
vi.mock('../api/moderacao', () => ({ fetchNotice: () => new Promise(() => {}), sendExplanation: vi.fn(), banAccount: vi.fn() }))

import { BanForm } from './BanForm'
import NoticeCard from './NoticeCard'

const html = (): string =>
  renderToStaticMarkup(<BanForm report={{ id: 'r' } as ReportItem} busy={false} onCancel={vi.fn()} run={vi.fn()} />)

describe('BanForm', () => {
  beforeEach(() => {
    h.state = { data: null, failed: false }
  })

  it('sem a lista de servidores não deixa banir', () => {
    expect(html()).toMatch(/<button[^>]*disabled=""[^>]*>Banir conta/)
    h.state = { data: null, failed: true }
    expect(html()).toContain('Não foi possível carregar os servidores')
  })

  it('só oferece passar quando há para quem', () => {
    const servers = [{ id: 'b', name: 'Beta', members: 1, candidates: [] }]
    h.state = { data: { events: [], punishment: null, protected: false, servers } satisfies ReportCase, failed: false }
    expect(html()).toContain('Só a pessoa dentro')
    expect(html()).not.toContain('Passar para outro membro')
    servers[0].candidates = [{ id: 'bia', name: 'Bia', admin: true }] as never
    expect(html()).toContain('Passar para outro membro')
  })
})

it('o cartão do aviso não mostra nada enquanto carrega', () => {
  expect(renderToStaticMarkup(<NoticeCard id="n" full />)).toBe('')
})
