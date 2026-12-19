import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import type { MatchView } from '../api/salinhas'
import { duelo, noActions, vagas } from '../lib/fixtures.test-utils'
import { MatchDetail } from './MatchPage'

const render = (match: MatchView | undefined, missing = false): string =>
  renderToStaticMarkup(
    <MemoryRouter>
      <MatchDetail match={match} missing={missing} viewer={{ userId: 'ana', serverIds: ['toca'] }} actions={noActions()} />
    </MemoryRouter>
  )

vi.mock('../hooks/useMatchActions', () => ({ useMatchActions: () => ({}) }))

describe('MatchDetail', () => {
  it('carregando e partida que sumiu', () => {
    expect(render(undefined)).toContain('Carregando…')
    expect(render(undefined, true)).toContain('Esta partida não está mais disponível.')
  })

  it('vagas: jogo, call, lugares e as ações de quem publicou', () => {
    const html = render(vagas({ note: 'Prata pra cima' }))
    expect(html).toContain('Valorant')
    expect(html).toContain('call Jogatina da Toca')
    expect(html).toContain('2 vagas livres')
    expect(html).toContain('Prata pra cima')
    expect(html).toContain('Cancelar partida')
  })

  it('duelo aceito: os dois lados e o placar de confirmados; encerrada sem ações', () => {
    const html = render(duelo(true))
    expect(html).toContain('Duelo de Valorant · 2 contra 2')
    expect(html).toContain('Clã')
    expect(html).toContain('2 de 4 confirmados')
    const ended = render(duelo(false, { status: 'cancelled' }))
    expect(ended).toContain('· encerrada')
    expect(ended).not.toContain('Cancelar partida')
  })
})
