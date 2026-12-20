import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { MatchView } from '../api/salinhas'
import { duelo, noActions, seat, vagas } from '../lib/fixtures.test-utils'
import { TeamsView } from './TeamsModal'

const render = (match: MatchView, me: string | null): string =>
  renderToStaticMarkup(<TeamsView match={match} me={me} actions={noActions()} onClose={() => {}} />)

describe('TeamsView', () => {
  it('vagas: quem criou, quem já está na call e as vagas esperando', () => {
    const html = render(vagas({ seats: [seat('a', 0, 'ana'), seat('a', 1, null, true), seat('a', 2, 'caio'), seat('a', 3)] }), 'ana')
    expect(html).toContain('CRIOU')
    expect(html).toContain('(você)')
    expect(html).toContain('confirmado')
    expect(html).toContain('esperando alguém')
    expect(html).toContain('3 de 4')
    // Quem criou tira os outros, nunca a si mesma.
    expect(html).toContain('Tirar CAIO do time')
    expect(html).not.toContain('Tirar ANA do time')
    expect(html).not.toContain('Sair do time')
  })

  it('duelo aceito: as duas colunas; quem entrou pode sair', () => {
    const match = duelo(true, { seats: [seat('a', 0, 'ana'), seat('a', 1, 'caio'), seat('b', 0, 'bia'), seat('b', 1)] })
    const html = render(match, 'caio')
    expect(html).toContain('Toca')
    expect(html).toContain('Clã')
    expect(html).toContain('ACEITOU')
    expect(html).toContain('Sair do time')
    expect(html).not.toContain('Tirar')
  })

  it('duelo sem rival: a coluna esperando', () => {
    expect(render(duelo(), null)).toContain('Esperando rival')
  })
})
