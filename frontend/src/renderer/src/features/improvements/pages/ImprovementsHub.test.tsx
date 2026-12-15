import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { ImprovementsHubView } from './ImprovementsHub'

const render = (over: Partial<Parameters<typeof ImprovementsHubView>[0]> = {}): string =>
  renderToStaticMarkup(
    <MemoryRouter>
      <ImprovementsHubView proposalsStat={null} rankStat={null} canSendAvisos={false} {...over} />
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

  it('o card dos servidores de jogos tem a descrição e conta os servidores', () => {
    const html = render()
    expect(html).toContain('Minecraft, Terraria e o que vier: os servidores da Salinha para jogar junto.')
    expect(html).toContain('3 servidores')
  })

  it('o time tech ganha o card de avisos', () => {
    expect(render()).not.toContain('href="/melhorias/avisos"')
    expect(render({ canSendAvisos: true })).toContain('href="/melhorias/avisos"')
  })

  it('o time tech ganha o card do painel do time', () => {
    expect(render()).not.toContain('href="/admin"')
    const html = render({ canSendAvisos: true })
    expect(html).toContain('href="/admin"')
    expect(html).toContain('Painel do time')
    expect(html).toContain('Números, contas, servidores e auditoria. Só o time vê este card.')
  })

  it('o time tech ganha o card de denúncias com a contagem em aberto', () => {
    expect(render()).not.toContain('href="/melhorias/denuncias"')
    const html = render({ canManageReports: true, reportsStat: '2 em aberto' })
    expect(html).toContain('href="/melhorias/denuncias"')
    expect(html).toContain('2 em aberto')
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
