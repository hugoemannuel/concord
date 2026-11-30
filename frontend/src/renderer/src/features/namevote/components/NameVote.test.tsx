import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { NameVoteView } from '../api/nameVote'
import { gateOpen } from '../lib/gate'
import { NameVoteContent, type NameVoteContentProps } from './NameVoteContent'
import { NameVoteCardView } from './NameVoteCard'

const view: NameVoteView = {
  ends_at: '2026-12-16T02:59:00Z',
  closed: false,
  options: [
    { id: 's1', name: 'Resenha', author_username: 'marina', votes: 3, created_at: '2026-12-01T10:00:00Z' },
    { id: 's2', name: 'Quintal', author_username: 'joaop', votes: 1, created_at: '2026-12-02T10:00:00Z' }
  ],
  total: 4,
  my_vote: null,
  my_suggestions: 0,
  can_moderate: false
}

const noop = (): void => {}
const props = (over: Partial<NameVoteContentProps> = {}): NameVoteContentProps => ({
  view,
  sort: 'top',
  message: null,
  busy: false,
  draft: '',
  onDraft: noop,
  onSuggest: noop,
  onVote: noop,
  onUnvote: noop,
  onRemove: noop,
  onSort: noop,
  onClose: noop,
  ...over
})

const render = (over?: Partial<NameVoteContentProps>): string => renderToStaticMarkup(<NameVoteContent {...props(over)} />)

describe('NameVoteContent', () => {
  it('mostra o convite, o campo e os nomes com a contagem', () => {
    const html = render()
    expect(html).toContain('Votação aberta até 15 de dezembro')
    expect(html).toContain('Vamos lançar a Salinha oficialmente!')
    expect(html).toContain('Sugerir um nome')
    expect(html).toContain('Até 2 sugestões por pessoa.')
    expect(html).toContain('0/24')
    expect(html).toContain('2 nomes · 4 votos')
    expect(html).toContain('por @marina · 3 votos · 75%')
    expect(html.indexOf('Resenha')).toBeLessThan(html.indexOf('Quintal'))
    expect(html).toContain('Votar depois')
    expect(html).toContain('Dá para voltar aqui pelas Novidades.')
    expect(html).not.toContain('Remover')
  })

  it('com voto: botão "Seu voto", rodapé e "Pronto"', () => {
    const html = render({ view: { ...view, my_vote: 's2' } })
    expect(html).toContain('Seu voto')
    expect(html).toContain('aria-pressed="true"')
    expect(html).toContain('Você pode trocar o voto até 15/12.')
    expect(html).toContain('Pronto')
  })

  it('retorno do envio no lugar da ajuda', () => {
    expect(render({ message: 'Você já sugeriu 2 nomes.' })).toContain('Você já sugeriu 2 nomes.')
  })

  it('"Mais novos" põe a sugestão mais recente na frente', () => {
    const html = render({ sort: 'new' })
    expect(html.indexOf('Quintal')).toBeLessThan(html.indexOf('Resenha'))
  })

  it('tech vê o botão de remover', () => {
    expect(render({ view: { ...view, can_moderate: true } })).toContain('Remover Resenha')
  })

  it('encerrada: sem campo nem votos', () => {
    const html = render({ view: { ...view, closed: true } })
    expect(html).toContain('Votação encerrada')
    expect(html).not.toContain('Sugerir um nome')
    expect(html).not.toContain('>Votar<')
  })
})

describe('NameVoteCardView', () => {
  it('chama para a votação com o pódio', () => {
    const html = renderToStaticMarkup(<NameVoteCardView view={view} onOpen={noop} />)
    expect(html).toContain('Votação do novo nome da Salinha')
    expect(html).toContain('aberta até 15 de dezembro')
    expect(html).toContain('Ver votação e sugerir')
    expect(html).toContain('Resenha')
  })
})

describe('gateOpen', () => {
  const base = { logged: true, view, dismissed: false, forced: false }
  it('abre sozinho uma vez, com votação aberta e logado', () => {
    expect(gateOpen(base)).toBe(true)
    expect(gateOpen({ ...base, dismissed: true })).toBe(false)
    expect(gateOpen({ ...base, logged: false })).toBe(false)
    expect(gateOpen({ ...base, view: null })).toBe(false)
    expect(gateOpen({ ...base, view: { ...view, closed: true } })).toBe(false)
  })
  it('o card abre mesmo depois de visto (e encerrada)', () => {
    expect(gateOpen({ ...base, dismissed: true, forced: true, view: { ...view, closed: true } })).toBe(true)
  })
})
