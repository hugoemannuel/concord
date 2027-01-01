import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { useResizeGesture } from '../hooks/useResizeGesture'

const grip = vi.hoisted(() => ({ props: null as null | Record<string, unknown> }))
vi.mock('./CornerHandle', () => ({
  default: (props: Record<string, unknown>) => {
    grip.props = props
    return <i data-alca={String(props.percent)} />
  }
}))

import { renderToStaticMarkup } from 'react-dom/server'
import { useLiveSizeStore } from '../store/liveSizeStore'
import { LiveSizeBox, LiveSizeFrame } from './LiveSizeBox'

/** No render de servidor o zustand devolve o estado inicial. */
const saved = (stage: number | null): void => {
  useLiveSizeStore.getInitialState().stage = stage
}

const render = (): string =>
  renderToStaticMarkup(
    <LiveSizeBox>
      <LiveSizeFrame>
        <video />
      </LiveSizeFrame>
    </LiveSizeBox>
  )

interface FakeHandle {
  closest: () => object | null
  setAttribute: ReturnType<typeof vi.fn>
  setPointerCapture: ReturnType<typeof vi.fn>
}

/** A caixa da live no DOM: 800×400, com o centro em (500, 300). */
function fakeHandle(): { vars: Record<string, string>; attrs: Set<string>; handle: FakeHandle } {
  const vars: Record<string, string> = {}
  const attrs = new Set<string>()
  const box = {
    style: { setProperty: (k: string, v: string) => void (vars[k] = v) },
    setAttribute: (k: string) => void attrs.add(k),
    removeAttribute: (k: string) => void attrs.delete(k),
    getBoundingClientRect: () => ({ x: 100, y: 100, width: 800, height: 400 })
  }
  const handle: FakeHandle = { closest: () => box, setAttribute: vi.fn(), setPointerCapture: vi.fn() }
  return { vars, attrs, handle }
}

describe('tamanho da live no palco', () => {
  beforeEach(() => {
    saved(null)
    useLiveSizeStore.getState().resetSize('stage')
  })

  it('sem escolha ocupa o palco todo; com escolha, a fração guardada', () => {
    expect(render()).toContain('--live-scale:1')
    expect(render()).toContain('data-alca="100"')
    saved(0.6)
    expect(render()).toContain('--live-scale:0.6')
    expect(render()).toContain('data-alca="60"')
  })

  it('arrastar o canto muda só a caixa; soltar guarda para as próximas lives', () => {
    render()
    const { vars, attrs, handle } = fakeHandle()
    const h = grip.props!.handlers as ReturnType<typeof useResizeGesture>
    const at = (clientX: number, clientY: number): never =>
      ({ pointerId: 1, button: 0, clientX, clientY, currentTarget: handle, stopPropagation: () => {} }) as never
    h.onPointerDown(at(900, 500))
    h.onPointerMove(at(700, 400))
    expect(vars['--live-scale']).toBe('0.5')
    expect(attrs.has('data-resizing')).toBe(true)
    expect(handle.setAttribute).toHaveBeenCalledWith('aria-valuetext', '50%')
    expect(useLiveSizeStore.getState().stage).toBeNull()
    h.onPointerUp(at(700, 400))
    expect(attrs.has('data-resizing')).toBe(false)
    expect(useLiveSizeStore.getState().stage).toBe(0.5)
  })

  it('gesto cancelado devolve a live ao tamanho de antes', () => {
    render()
    const { vars, handle } = fakeHandle()
    const h = grip.props!.handlers as ReturnType<typeof useResizeGesture>
    const at = (clientX: number): never =>
      ({ pointerId: 1, button: 0, clientX, clientY: 500, currentTarget: handle, stopPropagation: () => {} }) as never
    h.onPointerDown(at(900))
    h.onPointerMove(at(600))
    // A alça já saiu da tela (outra live entrou): a caixa, que ficou, volta mesmo assim.
    handle.closest = () => null
    h.onPointerCancel(at(600))
    expect(vars['--live-scale']).toBe('1')
    expect(useLiveSizeStore.getState().stage).toBeNull()
  })
})
