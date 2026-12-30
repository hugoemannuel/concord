import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Server } from '../api/servers'
import type { ServerRailView } from '../lib/serverRailView'
import ServerFolderItem from './ServerFolderItem'

const SERVERS: Server[] = [
  { id: 's1', name: 'Alpha', owner_id: 'u1', created_at: '', updated_at: '' },
  { id: 's2', name: 'Beta', icon_url: 'https://x/b.png', owner_id: 'u1', created_at: '', updated_at: '' }
]

const quiet: ServerRailView = { dimmed: false, badge: 0, voice: null, requests: 0 }
const noop = (): void => {}

describe('ServerFolderItem', () => {
  it('recolhida mostra grade 2x2 com miniaturas dos servidores, selos agregados e nome acessível', () => {
    const html = renderToStaticMarkup(
      <ServerFolderItem
        name="Jogos"
        servers={SERVERS}
        collapsed={true}
        anyActive={false}
        view={{ dimmed: false, badge: 7, voice: 'active', requests: 0 }}
        onToggle={noop}
        onContextMenu={noop}
      >
        <div>filho</div>
      </ServerFolderItem>
    )
    expect(html).toContain('aria-label="Jogos"')
    expect(html).toContain('aria-expanded="false"')
    expect(html).toContain('>A<')
    expect(html).toContain('<img')
    expect(html).toContain('>7<')
    expect(html).toContain('aria-label="Chamada em andamento"')
    expect(html).not.toContain('filho')
  })

  it('expandida mostra cabeçalho com ícone de pasta e renderiza os servidores filhos dentro da pílula', () => {
    const html = renderToStaticMarkup(
      <ServerFolderItem
        name="Comunidades"
        servers={SERVERS}
        collapsed={false}
        anyActive={true}
        view={quiet}
        dropZone="inside"
        shiftPx={5}
        onToggle={noop}
        onContextMenu={noop}
      >
        <div data-testid="srv-inside">Servidores da pasta</div>
      </ServerFolderItem>
    )
    expect(html).toContain('aria-label="Comunidades"')
    expect(html).toContain('aria-expanded="true"')
    expect(html).toContain('Servidores da pasta')
    expect(html).toContain('translateY(5px)')
    expect(html).toContain('ring-2 ring-brand bg-brand/20')
    expect(html).not.toContain('scale-110')
  })

  it('mostra indicador padronizado recolhida e oculta expandida', () => {
    const collapsedActive = renderToStaticMarkup(
      <ServerFolderItem
        name="Jogos"
        servers={SERVERS}
        collapsed={true}
        anyActive={true}
        view={quiet}
        onToggle={noop}
        onContextMenu={noop}
      >
        <div />
      </ServerFolderItem>
    )
    expect(collapsedActive).toContain('data-rail-indicator')
    expect(collapsedActive).toContain('h-10')

    const collapsedIdle = renderToStaticMarkup(
      <ServerFolderItem
        name="Jogos"
        servers={SERVERS}
        collapsed={true}
        anyActive={false}
        view={quiet}
        onToggle={noop}
        onContextMenu={noop}
      >
        <div />
      </ServerFolderItem>
    )
    expect(collapsedIdle).toContain('group/rail-item')
    expect(collapsedIdle).toContain('group-hover/rail-item:h-5')

    const expanded = renderToStaticMarkup(
      <ServerFolderItem
        name="Jogos"
        servers={SERVERS}
        collapsed={false}
        anyActive={true}
        view={quiet}
        onToggle={noop}
        onContextMenu={noop}
      >
        <div />
      </ServerFolderItem>
    )
    const indicatorMatch = expanded.match(/data-rail-indicator[^>]*class="([^"]*)"/)
    expect(indicatorMatch?.[1]).toContain('h-0')
    expect(indicatorMatch?.[1]).not.toContain('h-10')
    expect(indicatorMatch?.[1]).not.toContain('group-hover/rail-item:h-5')
  })
})
