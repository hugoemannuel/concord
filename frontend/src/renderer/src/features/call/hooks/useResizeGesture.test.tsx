import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { useResizeGesture } from './useResizeGesture'

const actions = {
  begin: vi.fn(() => (p: { x: number }) => p.x),
  preview: vi.fn(),
  commit: vi.fn(),
  cancel: vi.fn(),
  reset: vi.fn(),
  keyStep: vi.fn((key: string) => (key === 'ArrowUp' ? 7 : null))
}

/** Os handlers da alça (o render de servidor não dispara eventos). */
function handlers(): ReturnType<typeof useResizeGesture> {
  let out: ReturnType<typeof useResizeGesture> | null = null
  const Probe = (): null => {
    out = useResizeGesture(actions)
    return null
  }
  renderToStaticMarkup(<Probe />)
  return out!
}

const handle = { setPointerCapture: vi.fn() }
const event = (over: object = {}): never =>
  ({
    pointerId: 1,
    button: 0,
    clientX: 0,
    clientY: 0,
    key: '',
    currentTarget: handle,
    preventDefault: vi.fn(),
    stopPropagation: vi.fn(),
    ...over
  }) as never

describe('useResizeGesture', () => {
  beforeEach(() => vi.clearAllMocks())

  it('arrastar mostra a cada movimento e guarda uma vez só, ao soltar', () => {
    const h = handlers()
    h.onPointerDown(event())
    h.onPointerMove(event({ clientX: 40 }))
    h.onPointerMove(event({ clientX: 60 }))
    expect(actions.preview.mock.calls.map(([size]) => size)).toEqual([40, 60])
    expect(actions.commit).not.toHaveBeenCalled()
    h.onPointerUp(event())
    h.onLostPointerCapture(event())
    expect(actions.commit).toHaveBeenCalledTimes(1)
    expect(actions.commit).toHaveBeenCalledWith(60, handle)
  })

  it('gesto cancelado pelo sistema volta ao que era', () => {
    const h = handlers()
    h.onPointerDown(event())
    h.onPointerMove(event({ clientX: 40 }))
    h.onPointerCancel(event())
    h.onLostPointerCapture(event())
    expect(actions.cancel).toHaveBeenCalledTimes(1)
    expect(actions.commit).not.toHaveBeenCalled()
  })

  it('botão direito não arrasta; duplo clique volta ao padrão', () => {
    const h = handlers()
    h.onPointerDown(event({ button: 2 }))
    h.onPointerMove(event({ clientX: 40 }))
    expect(actions.preview).not.toHaveBeenCalled()
    h.onDoubleClick(event())
    expect(actions.reset).toHaveBeenCalledTimes(1)
  })

  it('teclado: seta guarda, Enter volta ao padrão e a tecla não chega ao palco', () => {
    const h = handlers()
    const arrow = { key: 'ArrowUp', stopPropagation: vi.fn(), preventDefault: vi.fn() }
    h.onKeyDown(event(arrow))
    expect(actions.commit).toHaveBeenCalledWith(7, handle)
    expect(arrow.stopPropagation).toHaveBeenCalled()
    h.onKeyDown(event({ key: 'Enter' }))
    expect(actions.reset).toHaveBeenCalledTimes(1)
    const escape = { key: 'Escape', stopPropagation: vi.fn(), preventDefault: vi.fn() }
    h.onKeyDown(event(escape))
    expect(escape.stopPropagation).not.toHaveBeenCalled()
  })
})
