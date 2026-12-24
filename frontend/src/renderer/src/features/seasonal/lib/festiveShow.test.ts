import { describe, expect, it } from 'vitest'
import { EMPTY_SHOW, showReducer, type ShowState } from './festiveShow'
import type { Gift } from './giftDrop'

const gift = (id: number, kind: Gift['kind'] = 'comum'): Gift => ({ id, kind, art: 0, left: 10 * (id + 1), size: 44, duration: 10, delay: 0, sway: 0, spin: 0 })
const pass = { fromLeft: true, top: 20, rise: 0, scale: 1, duration: 10, golden: false }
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

  it('o trenó traz os presentes que vai soltar, e o Papai Noel joga cada um na hora dele', () => {
    const tossed = (id: number, delay: number): Gift => ({ ...gift(id), delay, fromTop: 20, sleigh: true })
    const flying = run(EMPTY_SHOW, { type: 'fly', pass, gifts: [tossed(0, 3), tossed(1, 5.5)] })
    expect(flying.pass).toEqual({ ...pass, tosses: [3, 5.5] })
    expect(flying.gifts.map((g) => g.id)).toEqual([0, 1])
    // Com um trenó ainda na tela, o outro não entra e os presentes dele também não.
    expect(run(flying, { type: 'fly', pass, gifts: [tossed(2, 4)] })).toBe(flying)
    // A leva avulsa entra mesmo com os presentes do trenó caindo.
    const both = run(flying, { type: 'wave', gifts: [gift(3)] })
    expect(both.gifts.map((g) => g.id)).toEqual([0, 1, 3])
    // Presentes do trenó anterior ainda caindo: o próximo passa sem jogar nada.
    const next = run(flying, { type: 'flyEnd' }, { type: 'fly', pass, gifts: [tossed(4, 4)] })
    expect(next.pass).toEqual(pass)
    expect(next.gifts.map((g) => g.id)).toEqual([0, 1])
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
    expect(state.bursts).toEqual([{ id: 1, x: 300, y: 200, kind: 'comum' }])
    expect(run(state, { type: 'burstEnd', id: 1 }).bursts).toEqual([])
  })

  it('clicar duas vezes no mesmo presente (ou num que já caiu) não solta fogos de novo', () => {
    const popped = run(EMPTY_SHOW, { type: 'wave', gifts: [gift(0)] }, { type: 'pop', id: 0, x: 1, y: 2 })
    expect(run(popped, { type: 'pop', id: 0, x: 1, y: 2 })).toBe(popped)
    expect(run(EMPTY_SHOW, { type: 'pop', id: 9, x: 1, y: 2 })).toBe(EMPTY_SHOW)
  })
})

describe('raros, dourado e o que o servidor contou', () => {
  it('o estouro leva a raridade do presente', () => {
    const state = run(EMPTY_SHOW, { type: 'wave', gifts: [gift(0, 'raro')] }, { type: 'pop', id: 0, x: 5, y: 6 })
    expect(state.bursts).toEqual([{ id: 0, x: 5, y: 6, kind: 'raro' }])
  })

  it('o Papai Noel dourado entra mesmo com um trenó comum passando', () => {
    const flying = run(EMPTY_SHOW, { type: 'fly', pass })
    const golden = run(flying, { type: 'fly', pass: { ...pass, golden: true } })
    expect(golden.pass?.golden).toBe(true)
    expect(golden.passKey).toBe(2)
    // E um comum não tira o dourado de cena.
    expect(run(golden, { type: 'fly', pass })).toBe(golden)
  })

  it('quando o servidor confirma, o estouro mostra quanto valeu', () => {
    const popped = run(EMPTY_SHOW, { type: 'wave', gifts: [gift(0, 'raro')] }, { type: 'pop', id: 0, x: 5, y: 6 })
    expect(run(popped, { type: 'gained', id: 0, gained: 3 }).bursts[0].gained).toBe(3)
    // A resposta de um estouro que já saiu de cena não faz nada.
    expect(run(popped, { type: 'gained', id: 9, gained: 3 })).toBe(popped)
  })
})
