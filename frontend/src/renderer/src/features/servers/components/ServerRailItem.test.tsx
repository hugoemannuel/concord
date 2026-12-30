import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import ServerRailItem from './ServerRailItem'
import type { ServerRailView } from '../lib/serverRailView'

const quiet: ServerRailView = { dimmed: false, badge: 0, voice: null, requests: 0 }
const noop = (): void => {}

function render(
  view: ServerRailView,
  extra: { iconUrl?: string | null; isActive?: boolean; suspended?: boolean } = {}
) {
  return renderToStaticMarkup(
    <ServerRailItem
      name="Brothers"
      isActive={false}
      view={view}
      onOpen={noop}
      onContextMenu={noop}
      {...extra}
    />
  )
}

describe('ServerRailItem', () => {
  it('sem ícone mostra a inicial e o nome acessível, sem title nativo', () => {
    const html = render(quiet)
    expect(html).toContain('>B<')
    expect(html).toContain('aria-label="Brothers"')
    expect(html).not.toContain('title=')
    expect(html).not.toContain('role="tooltip"')
  })

  it('com ícone usa a imagem', () => {
    expect(render(quiet, { iconUrl: 'https://x/y.png' })).toContain('<img')
  })

  it('selo de não lidas, apagado e ativo', () => {
    const html = render({ dimmed: true, badge: 120, voice: null, requests: 0 }, { isActive: true })
    expect(html).toContain('99+')
    expect(html).toContain('opacity-50')
    expect(html).toContain('bg-brand text-white')
  })

  it('selo de voz diferencia a minha call da call alheia', () => {
    expect(render({ ...quiet, voice: 'mine' })).toContain('aria-label="Em chamada"')
    expect(render({ ...quiet, voice: 'active' })).toContain('aria-label="Chamada em andamento"')
  })

  it('servidor suspenso mostra indicador visual e rótulo acessível com "(suspenso)"', () => {
    const html = render(quiet, { suspended: true })
    expect(html).toContain('aria-label="Brothers (suspenso)"')
    expect(html).toContain('aria-label="Servidor suspenso"')
    expect(html).toContain('bg-danger text-white')
    expect(html).toContain('<svg')
  })

  it('aplica deslocamento vertical suave via translateY e destaque de agrupamento sem scale', () => {
    const html = renderToStaticMarkup(
      <ServerRailItem
        name="Brothers"
        isActive={false}
        view={quiet}
        shiftPx={-5}
        dropZone="inside"
        onOpen={noop}
        onContextMenu={noop}
      />
    )
    expect(html).toContain('translateY(-5px)')
    expect(html).toContain('ring-2 ring-brand bg-brand/20')
    expect(html).not.toContain('scale-110')
    expect(html).not.toContain('draggable="true"')
  })

  it('usa o indicador lateral padronizado nos estados ativo e inativo', () => {
    const idle = render(quiet)
    expect(idle).toContain('group/rail-item')
    expect(idle).toContain('data-rail-indicator')
    expect(idle).toContain('-left-3')
    expect(idle).toContain('w-1')
    expect(idle).toContain('group-hover/rail-item:h-5')

    const active = render(quiet, { isActive: true })
    expect(active).toContain('data-rail-indicator')
    expect(active).toContain('h-10')
  })
})
