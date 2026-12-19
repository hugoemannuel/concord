import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactElement } from 'react'
import { ANNOUNCEMENTS } from '../../announcements/lib/registry'
import CobbleverseAnnouncement, { CobbleverseAnnouncementContent } from './CobbleverseAnnouncement'
import GameServersAnnouncement from './GameServersAnnouncement'

vi.mock('../api/gameSuggestions', () => ({ sendGameSuggestion: vi.fn() }))

const TITLE = 'Chegou o Cobbleverse da Salinha!'
const TEXT =
  'Agora também temos um servidor de Minecraft com Pokémon: capture, batalhe, desafie ginásios e enfrente raids com a galera. No Windows, o instalador baixa e instala todos os mods sozinho, no Minecraft original ou alternativo.'

const setup = () => {
  const props = { onClose: vi.fn(), onOpen: vi.fn(), onDownload: vi.fn() }
  return { props, tree: CobbleverseAnnouncementContent({ titleId: 't', ...props }) }
}

describe('anúncio do Cobbleverse', () => {
  const html = renderToStaticMarkup(<CobbleverseAnnouncementContent titleId="t" onClose={() => {}} onOpen={() => {}} />)

  it('tem os textos aprovados, sem a caixa de sugestão de jogo', () => {
    expect(html).toContain('Novidade')
    expect(html).toContain(TITLE)
    expect(html).toContain(TEXT)
    expect(html).not.toContain('Qual jogo você quer ver por aqui?')
  })

  it('o título nomeia o diálogo', () => {
    expect(html).toMatch(new RegExp(`<h2 id="t"[^>]*>${TITLE}</h2>`))
  })

  it('Baixar instalador, Ver jogos da Salinha e Fechar, todos type="button"', () => {
    expect(html).toMatch(/<button[^>]*type="button"[^>]*>.*Baixar instalador<\/button>/)
    expect(html).toMatch(/<button[^>]*type="button"[^>]*>Ver jogos da Salinha<\/button>/)
    expect(html).toMatch(/<button[^>]*type="button"[^>]*>Fechar<\/button>/)
    expect(html).not.toContain('type="submit"')
  })

  it('Baixar instalador abre o link do instalador e não fecha', () => {
    const { props, tree } = setup()
    findBy(tree, 'Baixar instalador').props.onClick?.()
    expect(props.onDownload).toHaveBeenCalledWith('https://salinha.bhrx.com.br/cobbleverse/instalar-cobbleverse.bat')
    expect(props.onClose).not.toHaveBeenCalled()
  })

  it('Ver jogos da Salinha abre a tela dos servidores de jogos', () => {
    const { props, tree } = setup()
    findBy(tree, 'Ver jogos da Salinha').props.onClick?.()
    expect(props.onOpen).toHaveBeenCalledWith('/melhorias/servidores-de-jogos')
  })

  it('Fechar fecha', () => {
    const { props, tree } = setup()
    findBy(tree, 'Fechar').props.onClick?.()
    expect(props.onClose).toHaveBeenCalled()
  })
})

describe('registro', () => {
  it('o anúncio do Cobbleverse vem depois do dos servidores de jogos e continua na lista', () => {
    const ids = ANNOUNCEMENTS.map((a) => a.id)
    expect(ids.indexOf('cobbleverse-da-salinha')).toBeGreaterThan(ids.indexOf('servidores-de-jogos'))
    expect(ANNOUNCEMENTS.find((a) => a.id === 'cobbleverse-da-salinha')?.Content).toBe(CobbleverseAnnouncement)
    expect(ANNOUNCEMENTS.find((a) => a.id === 'servidores-de-jogos')?.Content).toBe(GameServersAnnouncement)
  })
})

type El = ReactElement<{ children?: unknown; onClick?: () => void }>

/** Acha o botão pelo texto na árvore de elementos (sem DOM). */
function findBy(node: unknown, text: string): El {
  const found = walk(node, text)
  if (!found) throw new Error(`sem "${text}"`)
  return found
}

function walk(node: unknown, text: string): El | null {
  if (Array.isArray(node)) return node.map((n) => walk(n, text)).find(Boolean) ?? null
  if (!node || typeof node !== 'object' || !('props' in node)) return null
  const el = node as El
  if (el.props.children === text) return el
  return walk(el.props.children, text)
}
