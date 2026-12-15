import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

// O Modal abre num portal (precisa do DOM): aqui basta o conteúdo.
vi.mock('../../../../shared/ui/Modal', () => ({
  default: ({ title, children }: { title: string; children: React.ReactNode }) => (
    <div>
      {title}
      {children}
    </div>
  )
}))
import type { ApoioReport } from '../../api/envios/apoio'
import type { ComunicadoEnvio } from '../../api/envios/comunicados'
import { ApoioReportView } from './ApoioTab'
import ComunicadoConfirmations from './ComunicadoConfirmations'
import ComunicadoHistory from './ComunicadoHistory'
import SendStatus from './SendStatus'

const noop = (): void => {}

describe('SendStatus', () => {
  it('mostra o andamento', () => {
    const html = renderToStaticMarkup(
      <SendStatus
        progress={{ id: 'e', all: true, test: false, recipients: 142, sent: 70, failed: 1, started_at: '' }}
        busy
        last={null}
        onRetry={noop}
      />
    )
    expect(html).toContain('Enviando: 71 de 142')
    expect(html).toContain('aria-valuenow="50"')
    expect(html).toContain('1 sem receber até agora')
  })

  it('no fim, oferece repetir só com quem faltou', () => {
    const last = { input: { text: 'Oi', all: true, to: [], confirm_repeat: false, expected: 142 }, result: { sent: 140, failed: ['a', 'b'] } }
    const html = renderToStaticMarkup(<SendStatus progress={null} busy={false} last={last} onRetry={noop} />)
    expect(html).toContain('Pronto: 140 contas receberam.')
    expect(html).toContain('2 contas ficaram sem receber.')
    expect(html).toContain('Mandar de novo só para quem faltou (2)')
  })
})

describe('ComunicadoConfirmations', () => {
  const draft = { text: 'Oi, gente', testedText: 'Oi, gente', audience: 'all' as const, picked: [] }
  it('todas as contas pede para digitar o número e começa travado', () => {
    const html = renderToStaticMarkup(
      <ComunicadoConfirmations pending="all" draft={draft} accounts={142} onConfirm={noop} onCancel={noop} />
    )
    expect(html).toContain('Para confirmar, digite 142')
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*disabled/)
  })

  it('o repetido avisa que quem recebeu vai receber de novo', () => {
    const html = renderToStaticMarkup(
      <ComunicadoConfirmations pending="repeat" draft={draft} accounts={142} onConfirm={noop} onCancel={noop} />
    )
    expect(html).toContain('há menos de 10 minutos')
  })

  it('sem nada pendente, nada aparece', () => {
    expect(
      renderToStaticMarkup(<ComunicadoConfirmations pending={null} draft={draft} accounts={142} onConfirm={noop} onCancel={noop} />)
    ).toBe('')
  })
})

describe('ComunicadoHistory', () => {
  const envio: ComunicadoEnvio = {
    id: 'e1',
    author: null,
    via_vps: true,
    text: 'Primeira linha\nsegunda',
    all: true,
    recipients: 142,
    sent: 142,
    failed: [],
    started_at: '2026-12-14T12:00:00Z',
    finished_at: '2026-12-14T12:00:05Z'
  }
  it('lista autor, para quem e o resultado', () => {
    const html = renderToStaticMarkup(<ComunicadoHistory list={[envio]} sendingId={null} />)
    expect(html).toContain('VPS')
    expect(html).toContain('Todas as contas (142)')
    expect(html).toContain('142 receberam')
    expect(html).toContain('<summary')
  })

  it('vazio e carregando', () => {
    expect(renderToStaticMarkup(<ComunicadoHistory list={[]} sendingId={null} />)).toContain('Nenhum comunicado')
    expect(renderToStaticMarkup(<ComunicadoHistory list={null} sendingId={null} />)).toContain('Carregando')
  })
})

describe('ApoioReportView', () => {
  const report: ApoioReport = {
    campaign: 'coracao-2026',
    ends_at: '2026-12-20T03:00:00Z',
    closed: false,
    closed_at: null,
    total_cents: 9700,
    supporters: [
      {
        user_id: 'u1',
        username: 'bia',
        display_name: 'Bia',
        avatar_url: '',
        position: 1,
        total_cents: 9000,
        donations: 2,
        first_at: '2026-12-01T10:00:00Z',
        last_at: '2026-12-02T10:00:00Z',
        hidden: true
      },
      {
        user_id: 'u2',
        username: 'caio',
        display_name: '',
        avatar_url: '',
        position: 2,
        total_cents: 700,
        donations: 1,
        first_at: '2026-12-01T10:00:00Z',
        last_at: '2026-12-01T10:00:00Z',
        hidden: false
      }
    ]
  }
  it('mostra o total, cada apoiador com valor e quem está oculto', () => {
    const html = renderToStaticMarkup(<ApoioReportView report={report} />)
    expect(html).toContain('R$ 97,00')
    expect(html).toContain('R$ 90,00')
    expect(html).toContain('Bia')
    expect(html).toContain('Oculto no top 10')
    expect(html).toContain('caio')
    expect(html).toContain('2 Pix')
    expect(html).toContain('Aberta até')
  })
})
