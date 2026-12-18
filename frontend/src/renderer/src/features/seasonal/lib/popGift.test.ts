import { describe, expect, it, vi } from 'vitest'
import { EMPTY_SHOW, type ShowAction, type ShowState } from './festiveShow'
import type { Gift } from './giftDrop'
import { popGift } from './popGift'

const gift = (over: Partial<Gift>): Gift => ({ id: 1, kind: 'comum', art: 0, left: 10, size: 44, duration: 10, delay: 0, sway: 0, spin: 0, ...over })
const scene = (...gifts: Gift[]): ShowState => ({ ...EMPTY_SHOW, gifts })

function deps(gained: number | null = 3) {
  const actions: ShowAction[] = []
  return {
    actions,
    playSound: vi.fn(),
    catchGift: vi.fn(() => Promise.resolve(gained)),
    dispatch: (a: ShowAction) => void actions.push(a)
  }
}

describe('clicar num presente', () => {
  it('o do servidor estoura na hora e, quando a contagem volta, mostra quanto valeu', async () => {
    const d = deps(3)
    popGift(scene(gift({ id: 4, kind: 'raro', serverId: 'abc' })), 4, 100, 200, d)
    expect(d.playSound).toHaveBeenCalledWith('raro')
    expect(d.actions).toEqual([{ type: 'pop', id: 4, x: 100, y: 200 }])
    expect(d.catchGift).toHaveBeenCalledWith('abc')
    await Promise.resolve()
    expect(d.actions[1]).toEqual({ type: 'gained', id: 4, gained: 3 })
  })

  it('o de enfeite estoura e não avisa o servidor', () => {
    const d = deps()
    popGift(scene(gift({ id: 2 })), 2, 1, 2, d)
    expect(d.actions).toEqual([{ type: 'pop', id: 2, x: 1, y: 2 }])
    expect(d.catchGift).not.toHaveBeenCalled()
  })

  it('o que o servidor não contou estoura sem número', async () => {
    const d = deps(null)
    popGift(scene(gift({ id: 4, serverId: 'velho' })), 4, 1, 2, d)
    await Promise.resolve()
    expect(d.actions).toHaveLength(1)
  })

  it('presente que já saiu de cena não faz nada', () => {
    const d = deps()
    popGift(scene(), 9, 1, 2, d)
    expect(d.actions).toEqual([])
    expect(d.playSound).not.toHaveBeenCalled()
  })
})
