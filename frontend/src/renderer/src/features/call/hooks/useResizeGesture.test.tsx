import { beforeEach, describe, expect, it, vi } from 'vitest'
// O render de servidor não roda efeitos: ficam aqui, e o teste faz a vez do React.
type Effect = { run: () => void | (() => void); deps?: readonly unknown[] }
const effects = vi.hoisted((): Effect[] => [])
vi.mock('react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react')>()),
  useEffect: (run: Effect['run'], deps?: Effect['deps']) => void effects.push({ run, deps }),
  useEffectEvent: <T,>(fn: T): T => fn
}))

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
function handlers(active?: boolean): ReturnType<typeof useResizeGesture> {
  let out: ReturnType<typeof useResizeGesture> | null = null
  const Probe = (): null => {
    out = useResizeGesture(actions, active)
    return null
  }
  effects.length = 0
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

  it('a alça sai da tela no meio do arrasto (a live acabou): volta ao que era, sem guardar', () => {
    const h = handlers(true)
    const [{ run, deps }] = effects
    expect(deps).toContain(true) // sumir sem desmontar (active vira false) também limpa
    const leave = run() as () => void
    h.onPointerDown(event())
    h.onPointerMove(event({ clientX: 40 }))
    leave()
    expect(actions.cancel).toHaveBeenCalledTimes(1)
    expect(actions.cancel).toHaveBeenCalledWith(handle)
    // Passar o mouse na alça seguinte não continua o arrasto antigo.
    actions.preview.mockClear()
    h.onPointerMove(event({ clientX: 90 }))
    h.onPointerUp(event())
    expect(actions.preview).not.toHaveBeenCalled()
    expect(actions.commit).not.toHaveBeenCalled()
  })

  it('sair da tela sem arrasto em andamento não mexe em nada', () => {
    handlers()
    ;(effects[0].run() as () => void)()
    expect(actions.cancel).not.toHaveBeenCalled()
  })
})
