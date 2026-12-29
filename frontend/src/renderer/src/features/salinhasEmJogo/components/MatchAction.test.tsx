import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import type { MatchView } from '../api/salinhas'
import { duelo, noActions, seat, vagas } from '../lib/fixtures.test-utils'
import type { Viewer } from '../lib/matches'
import MatchAction from './MatchAction'

const render = (match: MatchView, viewer: Viewer, inDetail = false): string =>
  renderToStaticMarkup(
    <MemoryRouter>
      <MatchAction match={match} viewer={viewer} actions={noActions()} inDetail={inDetail} />
    </MemoryRouter>
  )

describe('MatchAction', () => {
  it('vaga livre: Aceitar vaga; duelo: Pegar um lugar e Aceitar desafio', () => {
    expect(render(vagas(), { userId: 'bia', serverIds: [] })).toContain('Aceitar vaga')
    expect(render(duelo(), { userId: 'caio', serverIds: ['toca'] })).toContain('Pegar um lugar')
    expect(render(duelo(), { userId: 'bia', serverIds: ['cla'], manages: ['cla'] })).toContain(
      'Aceitar desafio'
    )
    expect(render(duelo(), { userId: 'lia', serverIds: ['cla'] })).toContain(
      'Quem gerencia o seu servidor aceita'
    )
  })

  it('quem já está vê "Você está nessa" e Entrar na call', () => {
    const html = render(vagas(), { userId: 'ana', serverIds: ['toca'] })
    expect(html).toContain('Você está nessa')
    expect(html).toContain('Entrar na call')
  })

  it('vaga interna oferece entrar no time só para membro do servidor', () => {
    const internal = vagas({ audience: 'server' })
    expect(render(internal, { userId: 'caio', serverIds: ['toca'] })).toContain('Entrar no time')
    expect(render(internal, { userId: 'teco', serverIds: ['cla'] })).not.toContain('Entrar no time')
  })

  it('no painel, sem ação: link para a partida; no detalhe, nada ou "Time completo"', () => {
    const full = vagas({ seats: [seat('a', 0, 'ana'), seat('a', 1, 'bia')] })
    expect(render(full, { userId: 'caio', serverIds: [] })).toContain('Time completo · ver partida')
    expect(render(duelo(), { userId: 'zeca', serverIds: [] })).toContain(
      'href="/melhorias/salinhas-em-jogo/m1"'
    )
    expect(render(full, { userId: 'caio', serverIds: [] }, true)).toContain('Time completo')
    expect(render(duelo(), { userId: 'zeca', serverIds: [] }, true)).toBe('')
  })
})
