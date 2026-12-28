import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

// Sem DOM: o portal vira o próprio conteúdo.
vi.mock('react-dom', async (original) => ({
  ...(await original<typeof import('react-dom')>()),
  createPortal: (node: React.ReactNode) => node
}))

import HoverCard, { HoverCardPanel } from './HoverCard'

describe('HoverCard fechado', () => {
  const html = renderToStaticMarkup(
    <HoverCard label="Como funciona" summary="Faltam 60 XP." card={<p>Regras</p>}>
      {({ describedBy, open }) => (
        <button aria-describedby={describedBy} aria-expanded={open}>
          Barra
        </button>
      )}
    </HoverCard>
  )

  it('mostra só o gatilho, sem o conteúdo do cartão', () => {
    expect(html).toContain('Barra')
    expect(html).toContain('aria-expanded="false"')
    expect(html).not.toContain('Regras')
    expect(html).not.toContain('role="dialog"')
  })

  it('o gatilho já é descrito pelo resumo, mesmo fechado', () => {
    const id = /aria-describedby="([^"]+)"/.exec(html)?.[1]
    expect(html).toContain(`<span id="${id}" hidden="">Faltam 60 XP.</span>`)
  })
})

describe('HoverCardPanel', () => {
  const anchor = (left: number, right: number): HTMLElement =>
    ({
      getBoundingClientRect: () => ({ left, right, top: 600, bottom: 630 })
    }) as unknown as HTMLElement
  const render = (width: number, pinned: boolean): string => {
    vi.stubGlobal('window', { innerWidth: width, innerHeight: 740 })
    return renderToStaticMarkup(
      <HoverCardPanel
        anchor={anchor(80, 300)}
        label="Como funciona"
        pinned={pinned}
        onClose={() => {}}
        panelRef={{ current: null }}
      >
        <p>Regras</p>
      </HoverCardPanel>
    )
  }

  beforeEach(() => vi.stubGlobal('document', { body: {} }))
  afterEach(() => vi.unstubAllGlobals())

  it('é um diálogo com o título como nome, ao lado do gatilho', () => {
    const html = render(1280, false)
    const titleId = /role="dialog" aria-labelledby="([^"]+)"/.exec(html)?.[1]
    expect(html).toContain(`id="${titleId}"`)
    expect(html).toContain('left:308px;width:320px')
    expect(html).toContain('Regras')
  })

  it('em 360 px fica dentro da tela', () => {
    expect(render(360, true)).toContain('left:32px;width:320px')
  })

  it('preso (toque ou Enter) ganha o X; aberto pelo mouse, não', () => {
    expect(render(1280, true)).toContain('aria-label="Fechar"')
    expect(render(1280, false)).not.toContain('aria-label="Fechar"')
  })
})
