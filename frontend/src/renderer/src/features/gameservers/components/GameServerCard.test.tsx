import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactElement } from 'react'
import { GAME_SERVERS } from '../lib/gameServers'
import GameServerCard from './GameServerCard'

const [minecraft, terraria, cobbleverse] = GAME_SERVERS

describe('GameServerCard com instalador de mods', () => {
  const INSTALLER = 'Baixar instalador de mods'
  const HINT = 'Para Windows. Baixa e instala todos os mods sozinho.'

  it('o Cobbleverse mostra a ação de baixar o instalador e a linha de apoio', () => {
    const html = renderToStaticMarkup(<GameServerCard server={cobbleverse} onCopy={() => {}} />)
    expect(html).toContain('Minecraft Cobbleverse')
    expect(html).toContain('Java 1.21.1')
    expect(html).toContain('cobbleverse-salinha.bhrx.com.br')
    expect(html).toMatch(new RegExp(`<button[^>]*type="button"[^>]*>.*${INSTALLER}</button>`))
    expect(html).toContain(HINT)
  })

  it('servidor sem instalador não mostra a ação', () => {
    const html = renderToStaticMarkup(<GameServerCard server={minecraft} onCopy={() => {}} />)
    expect(html).not.toContain(INSTALLER)
    expect(html).not.toContain(HINT)
  })

  it('a ação abre o link do instalador', () => {
    const onOpenInstaller = vi.fn()
    const button = findBy(GameServerCard({ server: cobbleverse, onCopy: () => {}, onOpenInstaller }), INSTALLER)
    button.props.onClick?.()
    expect(onOpenInstaller).toHaveBeenCalledWith('https://salinha.bhrx.com.br/cobbleverse/instalar-cobbleverse.bat')
  })
})

describe('GameServerCard', () => {
  it('nome, versão, endereço e o botão Copiar', () => {
    const html = renderToStaticMarkup(<GameServerCard server={minecraft} onCopy={() => {}} />)
    expect(html).toContain('Minecraft')
    expect(html).toContain('Versão Java 26.3 e Bedrock')
    expect(html).toContain('mine-salinha.bhrx.com.br')
    expect(html).toContain('Copiar')
    expect(html).not.toContain('Porta')
  })

  it('o Minecraft avisa que o Bedrock entra pelo mesmo endereço', () => {
    const html = renderToStaticMarkup(<GameServerCard server={minecraft} onCopy={() => {}} />)
    expect(html).toContain('No Bedrock (celular e Windows), use o mesmo endereço. A porta já vem preenchida.')
  })

  it('servidor sem nota não mostra linha de apoio', () => {
    const html = renderToStaticMarkup(<GameServerCard server={terraria} onCopy={() => {}} />)
    expect(html).not.toContain('Bedrock')
  })

  it('o Terraria mostra a porta separada do endereço', () => {
    const html = renderToStaticMarkup(<GameServerCard server={terraria} onCopy={() => {}} />)
    expect(html).toContain('1.4.6.2')
    expect(html).toContain('>terraria-salinha.bhrx.com.br<')
    expect(html).toContain('Porta')
    expect(html).toContain('>7777<')
  })

  it('endereço longo quebra a linha em vez de sumir em 360 px', () => {
    expect(renderToStaticMarkup(<GameServerCard server={terraria} onCopy={() => {}} />)).toContain('break-all')
  })

  it('Copiar copia só o endereço', () => {
    const onCopy = vi.fn()
    const html = renderToStaticMarkup(<GameServerCard server={terraria} onCopy={onCopy} />)
    expect(html).toContain('aria-label="Copiar endereço do Terraria"')
    const button = findCopy(GameServerCard({ server: terraria, onCopy }))
    button.props.onClick?.()
    expect(onCopy).toHaveBeenCalledWith('terraria-salinha.bhrx.com.br')
  })
})

type El = ReactElement<{ children?: unknown; onClick?: () => void; 'aria-label'?: string }>

/** Acha o botão de copiar na árvore de elementos (sem DOM). */
function findCopy(node: unknown): El {
  const found = walk(node, (el) => Boolean(el.props['aria-label']?.startsWith('Copiar')))
  if (!found) throw new Error('sem botão de copiar')
  return found
}

/** Acha o elemento cujo filho é exatamente o texto (sem DOM). */
function findBy(node: unknown, text: string): El {
  const found = walk(node, (el) => el.props.children === text)
  if (!found) throw new Error(`sem "${text}"`)
  return found
}

function walk(node: unknown, match: (el: El) => boolean): El | null {
  if (Array.isArray(node)) return node.map((n) => walk(n, match)).find(Boolean) ?? null
  if (!node || typeof node !== 'object' || !('props' in node)) return null
  const el = node as El
  if (match(el)) return el
  return walk(el.props.children, match)
}
