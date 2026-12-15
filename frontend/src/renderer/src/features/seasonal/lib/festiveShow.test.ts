import { describe, expect, it } from 'vitest'
import { EMPTY_SHOW, showReducer, type ShowState } from './festiveShow'
import type { Gift } from './giftDrop'

const gift = (id: number): Gift => ({ id, art: 0, left: 10 * (id + 1), size: 44, duration: 10, delay: 0, sway: 0, spin: 0 })
const pass = { fromLeft: true, top: 20, rise: 0, scale: 1, duration: 10 }
const run = (state: ShowState, ...actions: Parameters<typeof showReducer>[1][]): ShowState =>
  actions.reduce(showReducer, state)

describe('o que está passando na tela (trenó, presentes, fogos)', () => {
  it('começa vazio', () => {
    expect(EMPTY_SHOW).toEqual({ pass: null, passKey: 0, gifts: [], bursts: [] })
  })

  it('o trenó passa um de cada vez e some quando termina', () => {
    const flying = run(EMPTY_SHOW, { type: 'fly', pass })
    expect(flying.pass).toEqual(pass)
    expect(flying.passKey).toBe(1)
    // Outro sorteio com um trenó ainda na tela não reinicia a passagem.
    expect(run(flying, { type: 'fly', pass: { ...pass, top: 40 } })).toBe(flying)
    expect(run(flying, { type: 'flyEnd' }).pass).toBeNull()
  })

  it('uma leva nova só entra quando os presentes da anterior já saíram', () => {
    const first = run(EMPTY_SHOW, { type: 'wave', gifts: [gift(0), gift(1)] })
    expect(first.gifts.map((g) => g.id)).toEqual([0, 1])
    expect(run(first, { type: 'wave', gifts: [gift(2)] })).toBe(first)
    const landed = run(first, { type: 'land', id: 0 }, { type: 'land', id: 1 })
    expect(landed.gifts).toEqual([])
    expect(run(landed, { type: 'wave', gifts: [gift(2)] }).gifts.map((g) => g.id)).toEqual([2])
  })

  it('clicar num presente tira ele da queda e solta os fogos naquele ponto', () => {
    const state = run(EMPTY_SHOW, { type: 'wave', gifts: [gift(0), gift(1)] }, { type: 'pop', id: 1, x: 300, y: 200 })
    expect(state.gifts.map((g) => g.id)).toEqual([0])
    expect(state.bursts).toEqual([{ id: 1, x: 300, y: 200 }])
    expect(run(state, { type: 'burstEnd', id: 1 }).bursts).toEqual([])
  })

  it('clicar duas vezes no mesmo presente (ou num que já caiu) não solta fogos de novo', () => {
    const popped = run(EMPTY_SHOW, { type: 'wave', gifts: [gift(0)] }, { type: 'pop', id: 0, x: 1, y: 2 })
    expect(run(popped, { type: 'pop', id: 0, x: 1, y: 2 })).toBe(popped)
    expect(run(EMPTY_SHOW, { type: 'pop', id: 9, x: 1, y: 2 })).toBe(EMPTY_SHOW)
  })

  it('"clear" tira tudo de cena (tema desligado, opção desligada)', () => {
    const busy = run(EMPTY_SHOW, { type: 'fly', pass }, { type: 'wave', gifts: [gift(0)] }, { type: 'pop', id: 0, x: 1, y: 2 })
    expect(run(busy, { type: 'clear' })).toEqual({ ...EMPTY_SHOW, passKey: busy.passKey })
  })
})
