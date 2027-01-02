import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ReportItem } from '../api/reports'
import ReportEvidenceCard from './ReportEvidenceCard'

const baseProfileReport: ReportItem = {
  id: 'rep-1',
  target_type: 'profile',
  destination: 'server',
  status: 'open',
  category: 'explicit_avatar',
  details: 'avatar explícito',
  reporter_id: 'u1',
  reporter_username: 'ana',
  reporter_name: 'Ana',
  reported_user_id: 'u2',
  reported_username: 'bad',
  reported_name: 'Bad',
  server_id: 's1',
  evidence_snapshot: {
    profile: {
      user_id: 'u2',
      username: 'bad',
      display_name: 'Bad',
      avatar_url: '/api/profile-media/av-1.png',
      bio: 'bio suspeita',
      links: ['https://phish.example']
    }
  },
  resolution_note: '',
  created_at: '2026-12-14T20:00:00Z'
}

describe('ReportEvidenceCard', () => {
  it('oculta imagem sensível com spoiler e botão Mostrar imagem', () => {
    const html = renderToStaticMarkup(
      <ReportEvidenceCard report={baseProfileReport} onResolve={vi.fn()} />
    )
    expect(html).toContain('Conteúdo sensível ocultado')
    expect(html).toContain('Mostrar imagem')
    expect(html).toContain('blur-md')
  })

  it('mostra a frase do "digitando" quando a pessoa tem uma', () => {
    const { profile } = baseProfileReport.evidence_snapshot
    const report = {
      ...baseProfileReport,
      evidence_snapshot: { profile: { ...profile!, typing_text: 'frase ruim' } }
    }
    const html = renderToStaticMarkup(<ReportEvidenceCard report={report} onResolve={vi.fn()} />)
    expect(html).toContain('Quando digita: frase ruim')
  })

  it('a música da nota dá para ouvir; a do servidor vale quando a nota de lá é própria', () => {
    const { profile } = baseProfileReport.evidence_snapshot
    const music = { url: '/api/note-music/0b6e7a52-3c1f-4c47-9d0e-2f6a8b1c4d5e', title: 'Evidências', duration_ms: 9_000 }
    const htmlOf = (extra: object): string =>
      renderToStaticMarkup(
        <ReportEvidenceCard
          report={{ ...baseProfileReport, evidence_snapshot: { profile: { ...profile!, note_music: music, ...extra } } }}
          onResolve={vi.fn()}
        />
      )
    expect(htmlOf({})).toContain('Tocar Evidências')
    expect(htmlOf({ server_profile: { server_id: 's1', status_text: 'aqui' } })).not.toContain('Tocar')
  })

  it('renderiza links apenas como texto copiável e nunca como âncora clicável', () => {
    const html = renderToStaticMarkup(
      <ReportEvidenceCard
        report={{ ...baseProfileReport, category: 'suspicious_links' }}
        onResolve={vi.fn()}
      />
    )
    expect(html).toContain('>https://phish.example</code>')
    expect(html).toContain('Copiar link')
    expect(html).not.toContain('<a ')
    expect(html).not.toContain('href="https://phish.example"')
  })

  it('denúncia de mensagem mostra conteúdo, canal, ações de moderação e atalhos quando fornecidos', () => {
    const msgReport: ReportItem = {
      ...baseProfileReport,
      target_type: 'message',
      category: 'harassment',
      channel_id: 'c1',
      channel_name: 'geral',
      message_id: 'm1',
      evidence_snapshot: {
        message: {
          content: 'ofensa pesada',
          author_id: 'u2',
          author_name: 'Bad',
          author_username: 'bad',
          channel_id: 'c1',
          channel_name: 'geral',
          created_at: '2026-12-14T19:55:00Z'
        }
      }
    }
    const html = renderToStaticMarkup(
      <ReportEvidenceCard
        report={msgReport}
        onResolve={vi.fn()}
        onJumpToMessage={vi.fn()}
        onDeleteMessage={vi.fn()}
      />
    )
    expect(html).toContain('ofensa pesada')
    expect(html).toContain('#geral')
    expect(html).toContain('Ir para mensagem')
    expect(html).toContain('Excluir mensagem')
    expect(html).toContain('Resolver')
    expect(html).toContain('Arquivar')
  })
})
