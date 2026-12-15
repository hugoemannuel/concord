// O que está em cena no "show" do tema de Natal: o trenó que passa, os presentes
// caindo e os fogos dos que foram estourados. Um reducer puro; quem sorteia e
// marca o tempo é o componente (FestiveShow).

import type { FlybyPass } from './flyby'
import type { Gift } from './giftDrop'

export interface Burst {
  /** O id do presente que estourou. */
  id: number
  /** Centro do estouro, em px da janela. */
  x: number
  y: number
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
  | { type: 'burstEnd'; id: number }
  | { type: 'clear' }

export const EMPTY_SHOW: ShowState = { pass: null, passKey: 0, gifts: [], bursts: [] }

function pop(state: ShowState, id: number, x: number, y: number): ShowState {
  if (!state.gifts.some((g) => g.id === id)) return state
  return { ...state, gifts: state.gifts.filter((g) => g.id !== id), bursts: [...state.bursts, { id, x, y }] }
}

export function showReducer(state: ShowState, action: ShowAction): ShowState {
  switch (action.type) {
    case 'fly':
      return state.pass ? state : { ...state, pass: action.pass, passKey: state.passKey + 1 }
    case 'flyEnd':
      return { ...state, pass: null }
    case 'wave':
      return state.gifts.length > 0 ? state : { ...state, gifts: action.gifts }
    case 'land':
      return { ...state, gifts: state.gifts.filter((g) => g.id !== action.id) }
    case 'pop':
      return pop(state, action.id, action.x, action.y)
    case 'burstEnd':
      return { ...state, bursts: state.bursts.filter((b) => b.id !== action.id) }
    case 'clear':
      return { ...EMPTY_SHOW, passKey: state.passKey }
  }
}
