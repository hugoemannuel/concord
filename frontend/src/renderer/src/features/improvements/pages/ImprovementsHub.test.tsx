import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { ImprovementsHubView } from './ImprovementsHub'

const render = (over: Partial<Parameters<typeof ImprovementsHubView>[0]> = {}): string =>
  renderToStaticMarkup(
    <MemoryRouter>
      <ImprovementsHubView proposalsStat={null} rankStat={null} {...over} />
    </MemoryRouter>
  )

describe('ImprovementsHubView', () => {
  it('mostra os 4 cards, cada um levando à sua tela', () => {
    const html = render()
    expect(html).toContain('Propostas de melhorias')
    expect(html).toContain('Novidades')
    expect(html).toContain('Rank global')
    expect(html).toContain('Servidores de Jogos')
    expect(html).toContain('href="/proposals"')
    expect(html).toContain('href="/changelog"')
    expect(html).toContain('href="/ranking"')
    expect(html).toContain('href="/melhorias/servidores-de-jogos"')
    expect(html.match(/<a /g)).toHaveLength(4)
  })

  it('Salinhas em Jogo não tem card aqui (publica pelo menu do servidor, lista pela Home)', () => {
    const html = render()
    expect(html).not.toContain('Salinhas em Jogo')
    expect(html).not.toContain('href="/melhorias/salinhas-em-jogo"')
  })

  it('o card dos servidores de jogos tem a descrição e conta os servidores', () => {
    const html = render()
    expect(html).toContain('Minecraft, Terraria e o que vier: os servidores da Salinha para jogar junto.')
    expect(html).toContain('3 servidores')
  })

  it('as ferramentas do time não ficam aqui (têm a própria área no trilho)', () => {
    const html = render()
    for (const href of ['/admin', '/melhorias/avisos', '/melhorias/denuncias', '/time']) {
      expect(html).not.toContain(`href="${href}`)
    }
  })

  it('mostra os dados ao vivo quando existem', () => {
    const html = render({ proposalsStat: '2 em votação', rankStat: 'Sua posição: #7' })
    expect(html).toContain('2 em votação')
    expect(html).toContain('Sua posição: #7')
  })

  it('cabe em 360 px: uma coluna e só vira 3 colunas no md', () => {
    const html = render()
    expect(html).toContain('grid-cols-1')
    expect(html).toContain('md:grid-cols-3')
  })
})
