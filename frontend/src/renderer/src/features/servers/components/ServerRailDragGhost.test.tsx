import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Server } from '../api/servers'

vi.mock('react-dom', async () => {
  const actual = await vi.importActual<typeof import('react-dom')>('react-dom')
  return {
    ...actual,
    createPortal: (node: React.ReactNode) => node
  }
})

const { placeRailGhost, ServerRailDragGhost } = await import('./ServerRailDragGhost')

beforeEach(() => vi.stubGlobal('document', { body: {} }))
afterEach(() => vi.unstubAllGlobals())

const SERVERS: Server[] = [
  { id: 's1', name: 'Alpha', owner_id: 'u1', created_at: '', updated_at: '' },
  { id: 's2', name: 'Beta', owner_id: 'u1', created_at: '', updated_at: '' }
]

describe('placeRailGhost', () => {
  it('centraliza no ponteiro e respeita limites da viewport (360 px)', () => {
    const el = { style: { transform: '' } } as unknown as HTMLElement
    placeRailGhost(el, { x: 100, y: 200 }, { width: 360, height: 640 })
    expect(el.style.transform).toBe('translate3d(76px, 176px, 0)')

    placeRailGhost(el, { x: 2, y: 5 }, { width: 360, height: 640 })
    expect(el.style.transform).toBe('translate3d(8px, 8px, 0)')

    placeRailGhost(el, { x: 355, y: 635 }, { width: 360, height: 640 })
    expect(el.style.transform).toBe('translate3d(304px, 584px, 0)')

    placeRailGhost(null, { x: 10, y: 10 }, { width: 360, height: 640 })
  })
})

describe('ServerRailDragGhost', () => {
  it('renderiza servidor sem selo em move e com selo de pasta em create-folder', () => {
    const moveHtml = renderToStaticMarkup(
      <ServerRailDragGhost
        drag={{ kind: 'server', serverId: 's1', folderId: null }}
        actionKind="move"
        server={SERVERS[0]}
        attach={() => {}}
      />
    )
    expect(moveHtml).toContain('data-testid="rail-drag-ghost"')
    expect(moveHtml).toContain('aria-hidden="true"')
    expect(moveHtml).not.toContain('rail-ghost-folder-badge')

    const folderHtml = renderToStaticMarkup(
      <ServerRailDragGhost
        drag={{ kind: 'server', serverId: 's1', folderId: null }}
        actionKind="create-folder"
        server={SERVERS[0]}
        attach={() => {}}
      />
    )
    expect(folderHtml).toContain('rail-ghost-folder-badge')
  })

  it('renderiza pasta com grade de miniaturas e contador de servidores', () => {
    const html = renderToStaticMarkup(
      <ServerRailDragGhost
        drag={{ kind: 'folder', folderId: 'f1' }}
        actionKind="move"
        folderServers={SERVERS}
        attach={() => {}}
      />
    )
    expect(html).toContain('rail-ghost-count-badge')
    expect(html).toContain('>2<')
    expect(html).toContain('>A<')
    expect(html).toContain('>B<')
  })
})
