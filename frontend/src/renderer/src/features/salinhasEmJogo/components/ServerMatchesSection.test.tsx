import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { ServerMatchesView } from './ServerMatchesSection'

const render = (rows: Parameters<typeof ServerMatchesView>[0]['rows']): string =>
  renderToStaticMarkup(
    <MemoryRouter>
      <ServerMatchesView rows={rows} onPublish={() => {}} />
    </MemoryRouter>
  )

describe('ServerMatchesView', () => {
  it('lista as partidas com a etiqueta de aceito e o botão de publicar', () => {
    const html = render([{ id: 'd1', title: 'CS2 · desafio', sub: 'contra Toca, Hoje, 21:00', tag: 'ACEITO' }])
    expect(html).toContain('Salinhas em Jogo')
    expect(html).toContain('CS2 · desafio')
    expect(html).toContain('ACEITO')
    expect(html).toContain('aria-label="Publicar partida"')
    expect(html).toContain('Ver todas as partidas')
  })

  it('sem partida, a seção some', () => {
    expect(render([])).toBe('')
  })
})
