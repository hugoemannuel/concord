import { describe, expect, it, vi } from 'vitest'
import { axisPos, trackDrag } from './dividerDrag'

describe('arrasto da divisória do mosaico', () => {
  it('lado a lado anda na horizontal; empilhado, na vertical', () => {
    const point = { clientX: 30, clientY: 70 }
    expect(axisPos(point, 'row')).toBe(30)
    expect(axisPos(point, 'column')).toBe(70)
  })

  it('entrega o que andou desde o último movimento, não desde o começo', () => {
    const onDrag = vi.fn()
    const last = { current: 100 }
    trackDrag(last, 110, onDrag)
    trackDrag(last, 110, onDrag)
    trackDrag(last, 95, onDrag)
    expect(onDrag.mock.calls).toEqual([[10], [-15]])
  })

  it('passar o mouse por cima sem apertar não redimensiona', () => {
    const onDrag = vi.fn()
    const last = { current: null }
    trackDrag(last, 50, onDrag)
    expect(onDrag).not.toHaveBeenCalled()
    expect(last.current).toBeNull()
  })
})
