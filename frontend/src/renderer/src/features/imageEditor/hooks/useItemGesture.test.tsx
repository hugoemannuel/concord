import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi, type Mock } from 'vitest'
import { FULL_BOX } from '../lib/cropBox'
import type { PlacedLayer, TextLayer } from '../lib/layers'
import { useItemGesture, type Grabbed } from './useItemGesture'

const size = { width: 100, height: 100 }
const viewport = { image: size, view: { x: 0, y: 0, w: 100, h: 100 }, stage: size }
const item: TextLayer = { kind: 'text', id: 'a', text: 'oi', color: '#fff', filled: false, x: 0.5, y: 0.5, size: 0.1, angle: 0 }

type Touch = (pointerId: number, x: number, y: number) => void

function setup(grabbed: Grabbed | null = { item, pivot: null }): {
  onDrag: Mock<(item: PlacedLayer) => void>
  onDrop: Mock
  onTap: Mock
  down: Touch
  move: Touch
  up: Touch
} {
  const spies = { onDrag: vi.fn<(item: PlacedLayer) => void>(), onDrop: vi.fn(), onTap: vi.fn() }
  let handlers!: ReturnType<typeof useItemGesture>
  function Probe(): null {
    handlers = useItemGesture({ viewport, bounds: FULL_BOX, grab: () => grabbed, ...spies })
    return null
  }
  renderToStaticMarkup(<Probe />)
  const event = (pointerId: number, clientX: number, clientY: number): React.PointerEvent<HTMLElement> =>
    ({
      pointerId,
      clientX,
      clientY,
      currentTarget: { getBoundingClientRect: () => ({ left: 0, top: 0 }), setPointerCapture: () => {} }
    }) as unknown as React.PointerEvent<HTMLElement>
  return {
    ...spies,
    down: (...at: [number, number, number]) => handlers.onPointerDown!(event(...at)),
    move: (...at: [number, number, number]) => handlers.onPointerMove!(event(...at)),
    up: (...at: [number, number, number]) => handlers.onPointerUp!(event(...at))
  }
}

describe('useItemGesture', () => {
  it('arrastar mostra durante e confirma uma vez ao soltar', () => {
    const g = setup()
    g.down(1, 50, 50)
    g.move(1, 60, 50)
    g.up(1, 60, 50)
    expect(g.onDrag.mock.lastCall![0]).toMatchObject({ x: 0.6, y: 0.5 })
    expect(g.onDrop).toHaveBeenCalledTimes(1)
    expect(g.onTap).not.toHaveBeenCalled()
  })

  it('encostar e soltar é toque, mesmo tremendo um pouco', () => {
    const g = setup()
    g.down(1, 50, 50)
    g.move(1, 51, 51)
    g.up(1, 51, 51)
    expect(g.onTap).toHaveBeenCalledWith(item)
    expect(g.onDrag).not.toHaveBeenCalled()
    expect(g.onDrop).not.toHaveBeenCalled()
  })

  it('o segundo dedo aumenta; tirar um deles continua dali, sem pular', () => {
    const g = setup()
    g.down(1, 40, 50)
    g.down(2, 60, 50)
    g.move(1, 30, 50)
    g.move(2, 70, 50)
    const grown = g.onDrag.mock.lastCall![0]
    expect(grown.size).toBeCloseTo(0.2)
    g.up(2, 70, 50)
    g.move(1, 30, 50)
    expect(g.onDrag.mock.lastCall![0]).toEqual(grown)
    g.up(1, 30, 50)
    expect(g.onDrop).toHaveBeenCalledTimes(1)
  })

  it('no vazio nada acontece', () => {
    const g = setup(null)
    g.down(1, 5, 5)
    g.move(1, 50, 50)
    g.up(1, 50, 50)
    for (const spy of [g.onDrag, g.onDrop, g.onTap]) expect(spy).not.toHaveBeenCalled()
  })
})
