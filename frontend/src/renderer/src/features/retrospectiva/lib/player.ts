/** Quem conduz a história: em que tela está, de qual veio e se está parada. */
export interface PlayerState {
  count: number
  index: number
  /** A tela que fica por baixo enquanto a nova entra (null na primeira). */
  from: number | null
  /** Parada pelo botão. */
  paused: boolean
  /** Parada enquanto a pessoa segura. */
  held: boolean
}

export type PlayerAction = 'next' | 'back' | 'restart' | 'toggle' | 'hold' | 'release' | 'settle'

export const INITIAL_PLAYER = (count: number): PlayerState => ({
  count,
  index: 0,
  from: null,
  paused: false,
  held: false
})

function goTo(s: PlayerState, index: number): PlayerState {
  const target = Math.min(Math.max(index, 0), s.count - 1)
  if (target === s.index) return s
  return { ...s, index: target, from: s.index, paused: false, held: false }
}

export function playerReducer(s: PlayerState, action: PlayerAction): PlayerState {
  switch (action) {
    case 'next':
      return goTo(s, s.index + 1)
    case 'back':
      return goTo(s, s.index - 1)
    case 'restart':
      return goTo(s, 0)
    case 'toggle':
      return { ...s, paused: !s.paused }
    case 'hold':
      return { ...s, held: true }
    case 'release':
      return { ...s, held: false }
    case 'settle': // a nova terminou de entrar: a de baixo sai da página
      return { ...s, from: null }
  }
}

const KEYS: Record<string, PlayerAction> = {
  ArrowRight: 'next',
  ' ': 'next',
  ArrowLeft: 'back',
  p: 'toggle'
}

/** A tecla vira ação; espaço com o foco num botão é o clique dele. */
export function keyAction(key: string, onButton: boolean): PlayerAction | null {
  if (key === ' ' && onButton) return null
  return KEYS[key] ?? null
}

const BACK_ZONE = 1 / 3

export function tapAction(x: number, left: number, width: number): PlayerAction {
  return x - left < width * BACK_ZONE ? 'back' : 'next'
}
