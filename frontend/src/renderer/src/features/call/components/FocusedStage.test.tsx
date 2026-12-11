import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('./ParticipantTile', () => ({
  default: (p: { zoom?: string; onExitFocus?: () => void; onClose?: () => void }) => (
    <div
      data-tile=""
      data-zoom={p.zoom}
      data-exit={p.onExitFocus ? '1' : '0'}
      data-close={p.onClose ? '1' : '0'}
    />
  )
}))
vi.mock('../../palpites/components/PalpitePanel', () => ({
  default: ({ sharer }: { sharer: { id: string } }) => <div data-palpite-panel={sharer.id} />
}))
vi.mock('../store/callStore', () => ({
  useCallStore: (select: (s: object) => unknown) =>
    select({ setFocusedScreenUser: () => {}, stopWatchingScreen: () => {} })
}))
vi.mock('../store/annotationStore', () => ({
  useAnnotationStore: (select: (s: object) => unknown) => select({ drawingActive: {} })
}))
vi.mock('../hooks/useScreenTileProps', () => ({
  useScreenTileProps: () => ({ watchers: [], locallyMuted: false, onContextMenu: undefined })
}))

// renderToStaticMarkup lê o estado inicial do zustand: troca o store por um simulado.
const stripState = { hidden: false, toggle: () => {} }
vi.mock('../store/participantStripStore', () => ({
  useParticipantStripStore: (select: (s: typeof stripState) => unknown) => select(stripState)
}))

import { renderToStaticMarkup } from 'react-dom/server'
import FocusedStage from './FocusedStage'

const user = { id: 'u1', username: 'ana', display_name: 'Ana' }

const render = (local: boolean, strip: React.ReactNode = <span>faixa</span>): string =>
  renderToStaticMarkup(
    <FocusedStage
      entry={{ userId: 'u1', stream: null, local, watching: true }}
      user={user}
      strip={strip}
    />
  )

describe('FocusedStage', () => {
  beforeEach(() => {
    stripState.hidden = false
  })

  it('com a faixa visível oferece ocultar os participantes', () => {
    const html = render(false)
    expect(html).toContain('faixa')
    expect(html).toContain('Ocultar participantes')
    expect(html).not.toContain('inert')
  })

  it('com a preferência de ocultar, a faixa fica inerte e oferece mostrar', () => {
    stripState.hidden = true
    const html = render(false)
    expect(html).toContain('Mostrar participantes')
    expect(html).toContain('inert')
  })

  it('sem itens na faixa (strip=null), não renderiza a pílula de participantes', () => {
    const html = render(false, null)
    expect(html).not.toContain('Ocultar participantes')
    expect(html).not.toContain('Mostrar participantes')
  })

  it('na minha própria tela não passa onClose; na de outro sim, e passa onExitFocus ao tile', () => {
    expect(render(true)).toContain('data-close="0"')
    expect(render(false)).toContain('data-close="1"')
    expect(render(false)).toContain('data-exit="1"')
    expect(render(false)).not.toContain('Sair do modo foco')
  })
})

describe('FocusedStage: palpite', () => {
  it('o painel do palpite fica ao lado da live em foco, antes da faixa', () => {
    const html = render(false)
    const panel = html.indexOf('data-palpite-panel="u1"')
    expect(panel).toBeGreaterThan(html.indexOf('data-tile'))
    expect(panel).toBeLessThan(html.indexOf('faixa'))
  })
})

describe('FocusedStage: zoom', () => {
  it('a live de outra pessoa em foco tem zoom; a minha prévia não', () => {
    expect(render(false)).toContain('data-zoom="always"')
    expect(render(true)).toContain('data-zoom="off"')
  })
})
