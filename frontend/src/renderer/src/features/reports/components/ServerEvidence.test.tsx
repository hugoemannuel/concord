import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import type { ReportItem, ServerSnapshot } from '../api/reports'
import ReportEvidenceCard from './ReportEvidenceCard'

const server: ServerSnapshot = {
  server_id: 's1',
  name: 'Clube',
  icon_url: '/api/profile-media/icone',
  banner_url: '/api/server-profile-images/capa',
  description: 'descrição ruim',
  tag: 'RUIM',
  traits: ['🎮 Jogos'],
  games: ['Xadrez'],
  member_count: 7
}

const render = (over: Partial<ReportItem> = {}, snapshot: Partial<ServerSnapshot> = {}): string =>
  renderToStaticMarkup(
    <MemoryRouter>
      <ReportEvidenceCard
        report={
          {
            id: 'r1',
            target_type: 'server',
            destination: 'salinha',
            status: 'open',
            category: 'harassment',
            details: '',
            server_id: 's1',
            evidence_snapshot: { server: { ...server, ...snapshot } },
            created_at: '2026-12-27T12:00:00Z',
            ...over
          } as ReportItem
        }
        onResolve={vi.fn()}
      />
    </MemoryRouter>
  )

describe('evidência de servidor', () => {
  it('mostra o retrato inteiro, o id e o atalho para o painel', () => {
    const html = render()
    for (const text of ['Clube', 'RUIM', 'descrição ruim', '🎮 Jogos', 'Xadrez', '7 membros', 's1', 'Copiar ID']) {
      expect(html).toContain(text)
    }
    expect(html).toContain('/api/profile-media/icone')
    expect(html).toContain('/api/server-profile-images/capa')
    expect(html).toMatch(/href="\/admin\/servidores\?servidor=s1"[^>]*>Ver no painel/)
    expect(html).not.toContain('Conteúdo sensível ocultado')
  })

  it('denúncia de imagem ou de capa: as imagens nascem cobertas', () => {
    for (const category of ['server_icon', 'server_banner']) {
      expect(render({ category }).match(/Conteúdo sensível ocultado/g)).toHaveLength(2)
    }
  })

  it('servidor apagado: fica o id, sem atalho', () => {
    const html = render({ server_id: null })
    expect(html).toContain('Este servidor não existe mais.')
    expect(html).not.toContain('Ver no painel')
    expect(html).toContain('s1')
  })

  it('perfil privado visto pelo rank: avisa que só havia o nome e a imagem', () => {
    const html = render({}, { limited: true, banner_url: undefined, description: '', member_count: 0, traits: undefined, games: undefined, tag: '' })
    expect(html).toContain('só o nome e a imagem')
    expect(html).not.toContain('membros')
  })
})
