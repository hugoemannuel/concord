import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { RailHomeButton, RailIndicator, RailNavButton } from './ServerRailButtons'

function renderHome(isHome: boolean): string {
  return renderToStaticMarkup(
    <MemoryRouter>
      <RailHomeButton isHome={isHome} unread={0} onClick={vi.fn()} />
    </MemoryRouter>
  )
}

describe('RailIndicator', () => {
  it('usa tamanho, alinhamento e acessibilidade padronizados na borda esquerda', () => {
    const html = renderToStaticMarkup(<RailIndicator />)
    expect(html).toContain('data-rail-indicator')
    expect(html).toContain('aria-hidden="true"')
    expect(html).toContain('pointer-events-none')
    expect(html).toContain('-left-3')
    expect(html).toContain('w-1')
    expect(html).toContain('top-1/2')
    expect(html).toContain('-translate-y-1/2')
    expect(html).toContain('rounded-r-full')
    expect(html).toContain('motion-reduce:transition-none')
  })

  it('ativo expande para h-10; inativo expande no hover e focus-visible; oculto fica h-0', () => {
    const active = renderToStaticMarkup(<RailIndicator active />)
    expect(active).toContain('h-10')
    expect(active).not.toContain('group-hover/rail-item:h-5')

    const idle = renderToStaticMarkup(<RailIndicator />)
    expect(idle).toContain('h-0')
    expect(idle).toContain('group-hover/rail-item:h-5')
    expect(idle).toContain('group-has-[:focus-visible]/rail-item:h-5')

    const hidden = renderToStaticMarkup(<RailIndicator active hidden />)
    expect(hidden).toContain('h-0')
    expect(hidden).not.toContain('h-10')
    expect(hidden).not.toContain('group-hover/rail-item:h-5')
  })
})

describe('RailHomeButton', () => {
  it('expõe group/rail-item no wrapper para o indicador expandir no hover quando inativo', () => {
    const idle = renderHome(false)
    expect(idle).toContain('group/rail-item')
    expect(idle).toContain('data-rail-indicator')
    expect(idle).toContain('group-hover/rail-item:h-5')

    const active = renderHome(true)
    expect(active).toContain('group/rail-item')
    expect(active).toContain('data-rail-indicator')
    expect(active).toContain('h-10')
  })
})

describe('RailNavButton', () => {
  it('renderiza o indicador lateral padronizado nos estados ativo e inativo', () => {
    const renderNav = (active: boolean): string =>
      renderToStaticMarkup(
        <RailNavButton
          label="Melhorias"
          active={active}
          badge={0}
          icon={(cls) => <span className={cls} />}
          onClick={vi.fn()}
        />
      )

    const idle = renderNav(false)
    expect(idle).toContain('group/rail-item')
    expect(idle).toContain('data-rail-indicator')
    expect(idle).toContain('group-hover/rail-item:h-5')

    const active = renderNav(true)
    expect(active).toContain('data-rail-indicator')
    expect(active).toContain('h-10')
  })
})
