// O que as duas festas têm em comum: a cena (céu, neve, estrelas), as marcações
// de tempo e as fases da tela. Puro: o relógio e o desenho vêm de fora.

import { launch, type BurstKind, type Sky } from './fogos'
import { between, pick, type CenaCtx, type Rand } from './types'

/** abertura: só a cena; titulo: entra o letreiro; mensagem: o texto e o botão. */
export type Fase = 'contagem' | 'abertura' | 'titulo' | 'mensagem'

export interface Roteiro {
  /** Avança até `t` (segundos desde o começo; negativo na contagem). */
  step(t: number, dt: number): void
  draw(ctx: CenaCtx): void
  resize(w: number, h: number): void
  /** Clicou no céu: um fogo sobe até ali. */
  tap(x: number, y: number): void
  faseAt(t: number): Fase
}

export interface CenaOptions {
  w: number
  h: number
  rand: Rand
  maxSparks?: number
  /** Um fogo estourou em x (0 a 1 da largura). */
  onBurst?: (x: number) => void
}

/** Um fogo com hora marcada; x e y em fração da janela. */
export interface Cue {
  at: number
  x: number
  y: number
  kind: BurstKind
  colors: readonly string[]
  size?: number
}

export const cuesBetween = (cues: readonly Cue[], from: number, to: number): Cue[] =>
  cues.filter((c) => c.at > from && c.at <= to)

export function launchCue(sky: Sky, cue: Cue, rand: Rand): void {
  launch(
    sky,
    { x: cue.x * sky.w, y: cue.y * sky.h, kind: cue.kind, colors: cue.colors, size: cue.size },
    rand
  )
}

const KINDS: readonly BurstKind[] = ['peonia', 'peonia', 'anel', 'salgueiro', 'palmeira']

/** Um fogo sorteado, na faixa de cima e fora do meio (onde fica o letreiro). */
export function randomCue(at: number, palettes: readonly (readonly string[])[], rand: Rand): Cue {
  const side = rand() < 0.5 ? between(0.06, 0.3, rand()) : between(0.7, 0.94, rand())
  return {
    at,
    x: side,
    y: between(0.12, 0.42, rand()),
    kind: pick(KINDS, rand()),
    colors: pick(palettes, rand()),
    size: between(0.6, 1, rand())
  }
}

/** Depois da abertura os fogos seguem de vez em quando; ficando muito tempo na tela, mais raros. */
export function nextIdle(t: number, rand: Rand): number {
  return t + (t < 60 ? between(1.6, 3.6, rand()) : between(6, 11, rand()))
}
