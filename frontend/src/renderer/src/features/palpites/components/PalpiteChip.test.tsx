import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

// O hook lê o callStore (que puxa o LiveKit e o áudio): a vista é testada sozinha.
vi.mock('../hooks/usePalpiteChip', () => ({ usePalpiteChip: vi.fn() }))

import { HOVER_REVEAL } from '../../call/lib/hoverReveal'
import { PalpiteChipView } from './PalpiteChip'

const noop = (): void => {}

describe('PalpiteChipView', () => {
  it('sem palpite ativo: só com o mouse no tile, sem destaque', () => {
    const html = renderToStaticMarkup(
      <PalpiteChipView active={false} expanded={false} onToggle={noop} />
    )
    expect(html).toContain('Palpite')
    expect(html).toContain('aria-expanded="false"')
    expect(html).toContain(HOVER_REVEAL)
    expect(html).not.toContain('bg-brand ')
  })

  it('pediram à pessoa para cancelar: à vista, com o aviso mesmo com o painel fechado', () => {
    const html = renderToStaticMarkup(
      <PalpiteChipView active asked expanded={false} onToggle={noop} />
    )
    expect(html).not.toContain(HOVER_REVEAL)
    expect(html).toContain('bg-warning')
    expect(html).toContain('Pediram para cancelar o palpite')
    expect(
      renderToStaticMarkup(<PalpiteChipView active expanded={false} onToggle={noop} />)
    ).not.toContain('bg-warning')
  })

  it('com palpite ativo: à vista e em destaque', () => {
    const html = renderToStaticMarkup(<PalpiteChipView active expanded onToggle={noop} />)
    expect(html).toContain('aria-expanded="true"')
    expect(html).not.toContain('opacity-0')
    expect(html).toContain('bg-brand')
  })
})
