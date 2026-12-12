import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { GameServersAnnouncementContent } from './GameServersAnnouncement'

vi.mock('../api/gameSuggestions', () => ({ sendGameSuggestion: vi.fn() }))

describe('anúncio dos servidores de jogos', () => {
  const html = renderToStaticMarkup(<GameServersAnnouncementContent titleId="t" onClose={() => {}} onOpen={() => {}} />)

  it('tem os textos aprovados', () => {
    expect(html).toContain('Novidade')
    expect(html).toContain('A Salinha agora tem servidores de jogos')
    expect(html).toContain(
      'Já dá para jogar Minecraft e Terraria nos servidores da Salinha. E é só o começo: vamos colocar mais jogos.'
    )
    expect(html).toContain('Qual jogo você quer ver por aqui?')
    expect(html).toContain('Ex.: Valheim, Project Zomboid…')
  })

  it('Enviar sugestão, Ver servidores e Fechar; só o Enviar é submit', () => {
    expect(html).toContain('Enviar sugestão')
    expect(html).toMatch(/<button[^>]*type="button"[^>]*>Ver servidores<\/button>/)
    expect(html).toMatch(/<button[^>]*type="button"[^>]*>Fechar<\/button>/)
    expect(html.match(/type="submit"/g)).toHaveLength(1)
  })

  it('o título nomeia o diálogo', () => {
    expect(html).toMatch(/<h2 id="t"[^>]*>A Salinha agora tem servidores de jogos<\/h2>/)
  })
})
