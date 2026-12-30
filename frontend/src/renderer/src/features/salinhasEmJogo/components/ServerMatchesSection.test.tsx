import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { ServerMatchesView } from './ServerMatchesSection'

const render = (rows: Parameters<typeof ServerMatchesView>[0]['rows'], serverId = 'toca'): string =>
  renderToStaticMarkup(
    <MemoryRouter>
      <ServerMatchesView rows={rows} serverId={serverId} onPublish={() => {}} />
    </MemoryRouter>
  )

describe('ServerMatchesView', () => {
  it('lista as partidas com a etiqueta de aceito e o botão de publicar', () => {
    const html = render([
      { id: 'd1', title: 'CS2 · desafio', sub: 'contra Toca, Hoje, 21:00', tag: 'ACEITO' }
    ])
    expect(html).toContain('Salinhas em Jogo')
    expect(html).toContain('CS2 · desafio')
    expect(html).toContain('ACEITO')
    expect(html).toContain('aria-label="Publicar partida"')
    expect(html).toContain('Ver todas as partidas')
  })

  it('sem partida, mantém a entrada para encontrar parceiros no servidor', () => {
    const html = render([])
    expect(html).toContain('Procurando time')
    expect(html).toContain('href="/melhorias/salinhas-em-jogo?server=toca"')
  })
})
