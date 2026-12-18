// O que está em cena no "show" do tema de Natal: o trenó que passa, os presentes
// caindo e os fogos dos que foram estourados. Um reducer puro; quem sorteia e
// marca o tempo é o componente (FestiveShow).

import type { FlybyPass } from './flyby'
import type { Gift, GiftKind } from './giftDrop'

export interface Burst {
  /** O id do presente que estourou. */
  id: number
  /** Centro do estouro, em px da janela. */
  x: number
  y: number
  /** A raridade do presente: decide o tamanho dos fogos. */
  kind: GiftKind
  /** Quanto o servidor contou (chega depois do clique; sem ele não aparece número). */
  gained?: number
}

export interface ShowState {
  pass: FlybyPass | null
  /** Sobe a cada passagem: é a `key` que reinicia a animação do trenó. */
  passKey: number
  gifts: Gift[]
  bursts: Burst[]
}

export type ShowAction =
  | { type: 'fly'; pass: FlybyPass }
  | { type: 'flyEnd' }
  | { type: 'wave'; gifts: Gift[] }
  | { type: 'land'; id: number }
  | { type: 'pop'; id: number; x: number; y: number }
  | { type: 'gained'; id: number; gained: number }
  | { type: 'burstEnd'; id: number }

export const EMPTY_SHOW: ShowState = { pass: null, passKey: 0, gifts: [], bursts: [] }

/** Um trenó de cada vez; só o dourado (raro) entra por cima de um comum que está passando. */
function fly(state: ShowState, pass: FlybyPass): ShowState {
  if (state.pass && (state.pass.golden || !pass.golden)) return state
  return { ...state, pass, passKey: state.passKey + 1 }
}

function pop(state: ShowState, id: number, x: number, y: number): ShowState {
  const gift = state.gifts.find((g) => g.id === id)
  if (!gift) return state
  return { ...state, gifts: state.gifts.filter((g) => g.id !== id), bursts: [...state.bursts, { id, x, y, kind: gift.kind }] }
}

function gained(state: ShowState, id: number, amount: number): ShowState {
  if (!state.bursts.some((b) => b.id === id)) return state
  return { ...state, bursts: state.bursts.map((b) => (b.id === id ? { ...b, gained: amount } : b)) }
}

export function showReducer(state: ShowState, action: ShowAction): ShowState {
  switch (action.type) {
    case 'fly':
      return fly(state, action.pass)
    case 'flyEnd':
      return { ...state, pass: null }
    case 'wave':
      return state.gifts.length > 0 ? state : { ...state, gifts: action.gifts }
    case 'land':
      return { ...state, gifts: state.gifts.filter((g) => g.id !== action.id) }
    case 'pop':
      return pop(state, action.id, action.x, action.y)
    case 'gained':
      return gained(state, action.id, action.gained)
    case 'burstEnd':
      return { ...state, bursts: state.bursts.filter((b) => b.id !== action.id) }
  }
}
