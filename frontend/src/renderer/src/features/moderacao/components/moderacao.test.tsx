import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { ReportItem } from '../../reports/api/reports'
import type { NoticeView } from '../api/moderacao'
import CaseHistory from './CaseHistory'
import { NoticeForm } from './actionForms'
import ModerationPanel, { OpenActions } from './ModerationPanel'
import { NoticeCardView } from './NoticeCard'

const report = {
  id: 'r1',
  target_type: 'profile',
  status: 'open',
  reported_user_id: 'u2',
  evidence_snapshot: { profile: { avatar_url: '/a.png' } }
} as ReportItem

const actions = (r: Partial<ReportItem>): string =>
  renderToStaticMarkup(<OpenActions report={{ ...report, ...r }} onOpen={vi.fn()} />)

describe('ações da denúncia', () => {
  it('perfil: avisar, remover, suspender e banir', () => {
    const html = actions({})
    for (const label of ['Avisar a pessoa', 'Remover do perfil', 'Suspender', 'Banir']) expect(html).toContain(label)
  })

  it('mensagem não tem o que remover do perfil; já avisada vira "Avisar de novo"', () => {
    const html = actions({ target_type: 'message', notice_state: 'replied' })
    expect(html).not.toContain('Remover do perfil')
    expect(html).toContain('Avisar de novo')
  })

  it('conta apagada não tem ação', () => {
    expect(actions({ reported_user_id: null })).toContain('não existe mais')
    expect(actions({ target_type: 'server', reported_user_id: null })).toContain('O dono do servidor não tem mais conta.')
  })

  it('servidor: diz que a ação cai no dono e não oferece mexer no perfil dele', () => {
    const html = actions({ target_type: 'server', reported_name: 'Caio', reported_username: 'caio' })
    expect(html).toContain('Esta denúncia é do servidor.')
    expect(html).toContain('Caio (@caio)')
    for (const label of ['Avisar o dono', 'Suspender o dono', 'Banir o dono']) expect(html).toContain(label)
    expect(html).not.toContain('Remover do perfil')
  })

  it('servidor: o aviso já vem falando do servidor, sem itens do perfil', () => {
    const server = { ...report, target_type: 'server', evidence_snapshot: { server: { server_id: 's1', name: 'Clube' } } } as ReportItem
    const html = renderToStaticMarkup(<NoticeForm report={server} busy={false} onCancel={vi.fn()} run={vi.fn()} />)
    expect(html).toContain('Avisar o dono do servidor')
    expect(html).toContain('O seu servidor “Clube”')
    expect(html).not.toContain('O que precisa mudar')
  })

  it('finalizada: reativa a conta punida ou reabre', () => {
    const closed = { ...report, status: 'resolved' as const }
    const html = (r: ReportItem): string => renderToStaticMarkup(<ModerationPanel report={r} onChanged={vi.fn()} />)
    expect(html({ ...closed, punishment: 'banimento' })).toContain('Reativar conta')
    expect(html(closed)).toContain('Reabrir')
  })

  it('o aviso já vem com a mensagem do motivo e os itens denunciados', () => {
    const html = renderToStaticMarkup(<NoticeForm report={report} busy={false} onCancel={vi.fn()} run={vi.fn()} />)
    expect(html).toContain('alusão a assassinos')
    expect(html).toContain('Quem denunciou não é revelado')
    expect(html).not.toContain('Voltar à mensagem pronta')
  })
})

describe('histórico', () => {
  it('mostra a explicação escapada', () => {
    const html = renderToStaticMarkup(
      <CaseHistory events={[{ id: 1, kind: 'explicacao', actor_name: null, detail: { text: '<b>meme</b>' }, created_at: '2026-12-24T12:00:00Z' }]} />
    )
    expect(html).toContain('&lt;b&gt;meme')
    expect(renderToStaticMarkup(<CaseHistory events={[]} />)).toBe('')
  })
})

it('o histórico mostra o visto só no aviso', () => {
  const base = { actor_name: 'Lia', detail: { days: 3 }, created_at: '2026-12-24T12:00:00Z' }
  const html = renderToStaticMarkup(
    <CaseHistory events={[{ ...base, id: 1, kind: 'aviso', seen: false }, { ...base, id: 2, kind: 'reabertura', seen: null }]} />
  )
  expect(html.match(/Ainda não abriu/g)).toHaveLength(1)
})

describe('cartão do aviso', () => {
  const notice: NoticeView = {
    id: 'n1',
    rule: 'Discurso de ódio',
    items: ['avatar'],
    text: 'Troque a foto.',
    deadline: '2026-12-27T12:00:00Z',
    explanation: '',
    can_explain: true,
    closed: false
  }
  const card = (n: Partial<NoticeView>, full = false): string =>
    renderToStaticMarkup(<NoticeCardView notice={{ ...notice, ...n }} full={full} onExplain={vi.fn()} onEditProfile={vi.fn()} />)

  it('em aberto: prazo e os dois botões; o texto só na página', () => {
    const html = card({})
    expect(html).toContain('Responda até')
    expect(html).toContain('Me explicar')
    expect(html).toContain('Ajustar perfil')
    expect(html).not.toContain('Troque a foto.')
    expect(card({}, true)).toContain('Troque a foto.')
  })

  it('respondido, trocado por outro e finalizado não deixam explicar', () => {
    expect(card({ can_explain: false, explanation: 'era meme' })).toContain('Explicação enviada ao time.')
    expect(card({ can_explain: false })).toContain('trocado por um mais novo')
    const closed = card({ can_explain: false, closed: true })
    expect(closed).toContain('já finalizou')
    expect(closed).not.toContain('<button')
  })
})
