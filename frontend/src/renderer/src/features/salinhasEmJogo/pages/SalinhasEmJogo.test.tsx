import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import type { MatchView } from '../api/salinhas'
import { duelo, noActions, vagas } from '../lib/fixtures.test-utils'
import SalinhasEmJogo from './SalinhasEmJogo'

const state: { list: MatchView[] | null; failed: boolean } = { list: null, failed: false }
vi.mock('../hooks/useSalinhasList', () => ({ useSalinhasList: () => state }))
vi.mock('../hooks/useMatchActions', () => ({ useMatchActions: () => noActions() }))
vi.mock('../hooks/useViewer', () => ({ useViewer: () => ({ userId: 'zeca', serverIds: [] }) }))

const render = (): string =>
  renderToStaticMarkup(
    <MemoryRouter>
      <SalinhasEmJogo />
    </MemoryRouter>
  )

describe('SalinhasEmJogo', () => {
  beforeEach(() => {
    state.list = null
    state.failed = false
  })

  it('abas, botão de publicar (topo e rodapé do celular) e carregando', () => {
    const html = render()
    expect(html).toContain('Vagas abertas')
    expect(html).toContain('Minhas partidas')
    expect(html.match(/Publicar partida/g)).toHaveLength(2)
    expect(html).toContain('Carregando…')
  })

  it('falha, lista vazia e cartões de vagas e duelo', () => {
    state.failed = true
    expect(render()).toContain('Não deu para carregar as partidas.')
    state.failed = false
    state.list = []
    expect(render()).toContain('Nenhuma vaga aberta agora.')
    state.list = [vagas(), duelo(false, { id: 'm2', game: 'CS2' })]
    const html = render()
    expect(html).toContain('2 vagas livres')
    expect(html).toContain('CS2')
    expect(html).toContain('Quem aceita?')
  })
})
