import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { MatchView } from '../api/salinhas'
import { duelo, noActions, seat, vagas } from '../lib/fixtures.test-utils'
import type { PostAction } from '../lib/postAction'
import MatchPostCardView from './MatchPostCard'

vi.mock('../../friends/components/ConfirmModal', () => ({ default: () => null }))

const render = (match: MatchView, action: PostAction, canRemove = false): string =>
  renderToStaticMarkup(
    <MatchPostCardView match={match} action={action} actions={noActions()} canRemove={canRemove} onShowTeams={() => {}} />
  )

describe('MatchPostCardView', () => {
  it('vagas: o time, as vagas abertas e "Tô dentro"', () => {
    const html = render(vagas({ note: 'Sem tóxico' }), { kind: 'join', label: 'Tô dentro' })
    expect(html).toContain('Valorant · vagas')
    expect(html).toContain('call Jogatina')
    expect(html).toContain('2 de 4')
    expect(html).toContain('2 vagas')
    expect(html).toContain('Sem tóxico')
    expect(html).toContain('Tô dentro')
    expect(html).toContain('Ver os times')
  })

  it('vagas cheias e uma vaga só', () => {
    const cheia = vagas({ seats: [seat('a', 0, 'ana'), seat('a', 1, 'bia')], team_size: 2 })
    expect(render(cheia, { kind: 'full' })).toContain('Time completo')
    const uma = vagas({ seats: [seat('a', 0, 'ana'), seat('a', 1)], team_size: 2 })
    expect(render(uma, { kind: 'none' })).toContain('1 vaga')
  })

  it('desafio sem rival: esperando e o aceite em nome do servidor', () => {
    const html = render(duelo(), { kind: 'accept', serverId: 'cla', label: 'Aceitar desafio pelo Clã' })
    expect(html).toContain('2 contra 2')
    expect(html).toContain('VS')
    expect(html).toContain('Esperando rival')
    expect(html).toContain('Aceitar desafio pelo Clã')
  })

  it('desafio aceito: os dois times e quem já está dentro', () => {
    const html = render(duelo(true), { kind: 'mine' })
    expect(html).toContain('Clã')
    expect(html).toContain('Você está no time')
    expect(html).toContain('Entrar na call')
  })

  it('"Remover partida" no próprio post para quem pode remover; os outros não veem', () => {
    expect(render(vagas(), { kind: 'mine' }, true)).toContain('Remover partida')
    expect(render(vagas(), { kind: 'join', label: 'Pegar a vaga' })).not.toContain('Remover partida')
  })

  it('quem não gerencia espera; partida fechada', () => {
    expect(render(duelo(), { kind: 'needsManager' })).toContain('Quem gerencia o servidor aceita o desafio')
    expect(render(vagas({ status: 'cancelled' }), { kind: 'closed', label: 'Partida cancelada' })).toContain('Partida cancelada')
  })
})
