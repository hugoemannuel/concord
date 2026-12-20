import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import type { MatchView } from '../api/salinhas'
import { noActions, seat, vagas } from '../lib/fixtures.test-utils'
import { HomeMatchesView } from './HomeMatchesSection'

// Só a parte sem dados: os hooks puxam a call e o store.
vi.mock('../hooks/useMatchActions', () => ({ useMatchActions: () => null }))
vi.mock('../hooks/useOpenMatches', () => ({ useOpenMatches: () => [] }))

const render = (mine: MatchView[], open: MatchView[]): string =>
  renderToStaticMarkup(
    <MemoryRouter>
      <HomeMatchesView
        mine={mine}
        open={open}
        viewer={{ userId: 'ana', serverIds: ['toca'] }}
        actions={noActions()}
        serverName={() => 'Toca'}
        onPublish={() => {}}
        onShowTeams={() => {}}
      />
    </MemoryRouter>
  )

describe('HomeMatchesView', () => {
  it('a minha partida com os times e o Remover; as abertas com a ação', () => {
    const outra = vagas({ id: 'b', created_by: 'zeca', server: { id: 'cla', name: 'Clã', icon_url: null }, seats: [seat('a', 0, 'zeca'), seat('a', 1)] })
    const html = render([vagas()], [outra])
    expect(html).toContain('Suas partidas')
    expect(html).toContain('Ver os times')
    expect(html).toContain('Remover partida')
    expect(html).toContain('Precisando de gente agora')
    expect(html).toContain('Pegar a vaga')
  })

  it('nada aberto: o convite a publicar', () => {
    const html = render([], [])
    expect(html).not.toContain('Suas partidas')
    expect(html).toContain('Nenhuma partida aberta agora.')
  })
})
