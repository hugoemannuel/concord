import { describe, expect, it } from 'vitest'
import { ignoreAnimationLoops } from './quietAnimations'

class FakeElement {
  heard: unknown[][] = []
  addEventListener(...args: unknown[]): void {
    this.heard.push(args)
  }
}

describe('ignoreAnimationLoops', () => {
  it('ninguém escuta a volta das animações; o resto chega igual, no elemento certo', () => {
    class Quiet extends FakeElement {}
    ignoreAnimationLoops(Quiet.prototype as unknown as Element)
    const el = new Quiet()
    const other = new Quiet()
    const listener = (): void => {}
    el.addEventListener('animationiteration', listener, false)
    el.addEventListener('animationend', listener, { capture: true })
    expect(el.heard).toEqual([['animationend', listener, { capture: true }]])
    expect(other.heard).toEqual([])
  })
})
