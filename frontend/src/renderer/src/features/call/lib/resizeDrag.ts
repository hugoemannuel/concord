import type { Point } from './liveSize'

/** Menos que isso é clique (ou o primeiro de um duplo clique), não arrasto. */
const THRESHOLD_PX = 3

/** Um arrasto de tamanho, de apertar a soltar: um ponteiro por vez. Puro, sem React. */
export class ResizeDrag {
  private active: {
    pointerId: number
    from: Point
    sizeAt: (p: Point) => number
    last: number | null
  } | null = null

  /** `sizeAt`: o tamanho com o ponteiro naquele lugar. false = já há outro dedo arrastando. */
  down(pointerId: number, from: Point, sizeAt: (p: Point) => number): boolean {
    if (this.active) return false
    this.active = { pointerId, from, sizeAt, last: null }
    return true
  }

  /** O tamanho novo, ou null enquanto ainda é clique. */
  move(pointerId: number, to: Point): number | null {
    const a = this.active
    if (!a || a.pointerId !== pointerId) return null
    if (a.last === null && Math.hypot(to.x - a.from.x, to.y - a.from.y) < THRESHOLD_PX) return null
    a.last = a.sizeAt(to)
    return a.last
  }

  /** A alça sumiu com o dedo nela. true = o tamanho já tinha mudado (há o que desfazer). */
  abandon(): boolean {
    const changed = this.active !== null && this.active.last !== null
    this.active = null
    return changed
  }

  /** Soltou: o tamanho final se houve arrasto. */
  end(pointerId: number): number | null {
    const a = this.active
    if (!a || a.pointerId !== pointerId) return null
    this.active = null
    return a.last
  }
}
