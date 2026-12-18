import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import type { MatchView } from '../api/salinhas'
import { duelo, noActions, vagas } from '../lib/fixtures.test-utils'
import MatchInviteEmbed, { MatchInviteCardView } from './MatchInviteEmbed'

const render = (match: MatchView): string =>
  renderToStaticMarkup(
    <MemoryRouter>
      <MatchInviteCardView match={match} actions={noActions()} />
    </MemoryRouter>
  )

vi.mock('../hooks/useMatchActions', () => ({ useMatchActions: () => ({}) }))

describe('MatchInviteEmbed', () => {
  it('mensagem de outra pessoa ou sem link não vira cartão', () => {
    const ID = '6f1c1b7e-8a5e-4a51-9f2a-111111111111'
    expect(renderToStaticMarkup(<MatchInviteEmbed content={`https://x.app/salinhas/${ID}`} authorId="outra-pessoa" />)).toBe('')
  })

  it('vagas abertas: servidor, jogo, call e Entrar na call', () => {
    const html = render(vagas())
    expect(html).toContain('Toca')
    expect(html).toContain('call Jogatina')
    expect(html).toContain('Entrar na call')
  })

  it('duelo aceito mostra os dois servidores; encerrada sem Entrar na call', () => {
    const html = render(duelo(true, { status: 'ended' }))
    expect(html).toContain('Toca x Clã')
    expect(html).toContain('· encerrada')
    expect(html).not.toContain('Entrar na call')
    expect(html).toContain('Ver a partida')
  })
})
