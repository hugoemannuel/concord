import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

const state = vi.hoisted(() => ({
  drawingActive: {} as Record<string, boolean>,
  hiddenSharers: {} as Record<string, boolean>,
  strokes: {} as Record<string, unknown[]>
}))

vi.mock('../store/callStore', () => ({
  useCallStore: (select: (s: { callId: string }) => unknown) => select({ callId: 'c1' })
}))
vi.mock('../store/annotationStore', () => ({
  selectVisibleStrokes:
    (sharerId: string) =>
    (s: { hiddenSharers: Record<string, boolean>; strokes: Record<string, unknown[]> }) =>
      s.hiddenSharers[sharerId] ? [] : (s.strokes[sharerId] ?? []),
  useAnnotationStore: (select: (s: unknown) => unknown) =>
    select({
      drawingActive: state.drawingActive,
      hiddenSharers: state.hiddenSharers,
      strokes: state.strokes,
      toggleDrawing: () => {}
    })
}))
vi.mock('./ScreenAnnotationCanvas', () => ({
  default: () => <div data-testid="canvas" />
}))
vi.mock('./ScreenAnnotationToolbar', () => ({
  default: () => <div data-testid="toolbar" />
}))

import ScreenAnnotations from './ScreenAnnotations'

const user = { id: 'u1', username: 'ana', display_name: 'Ana' }

describe('ScreenAnnotations', () => {
  beforeEach(() => {
    state.drawingActive = {}
    state.hiddenSharers = {}
    state.strokes = {}
  })

  it('sem desenho ativo e sem traços não monta canvas sobre o vídeo', () => {
    expect(renderToStaticMarkup(<ScreenAnnotations user={user} />)).toBe('')
  })

  it('com traços visíveis monta o canvas sem a barra de ferramentas', () => {
    state.strokes = { u1: [{ id: 's1' }] }
    const html = renderToStaticMarkup(<ScreenAnnotations user={user} />)
    expect(html).toContain('data-testid="canvas"')
    expect(html).not.toContain('data-testid="toolbar"')
  })

  it('com traços ocultos e fora do modo desenho não monta o canvas', () => {
    state.strokes = { u1: [{ id: 's1' }] }
    state.hiddenSharers = { u1: true }
    expect(renderToStaticMarkup(<ScreenAnnotations user={user} />)).toBe('')
  })

  it('no modo desenho monta o canvas e a barra de ferramentas', () => {
    state.drawingActive = { u1: true }
    const html = renderToStaticMarkup(<ScreenAnnotations user={user} />)
    expect(html).toContain('data-testid="canvas"')
    expect(html).toContain('data-testid="toolbar"')
  })
})
