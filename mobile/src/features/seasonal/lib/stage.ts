// Onde o trenó e os presentes passam, em px da tela: as contas que o desktop faz no CSS (assets/natalShow.css e
// natalRare.css). Puro; quem sorteia é flyby, giftDrop e sleighDrop.

import type { FlybyPass } from './flyby'
import type { Gift } from './giftDrop'
import { sampled, type Stops } from './loopStops'
import { swoopAt, type TossFrom } from './sleighDrop'

export interface Stage {
  w: number
  h: number
}

const clamp = (min: number, value: number, max: number): number => Math.min(max, Math.max(min, value))

export const sleighWidth = (w: number, golden: boolean): number => (golden ? clamp(208, w * 0.28, 400) : clamp(176, w * 0.24, 336))

/** A travessia, de 0 a 1: a posição do canto do trenó e a inclinação. */
export function sleighPath(pass: FlybyPass, { w, h }: Stage): { x: Stops; y: Stops; tilt: Stops } {
  const sw = sleighWidth(w, pass.golden)
  const ends = [-1.25 * sw, w + 0.25 * sw]
  const side = pass.fromLeft ? 1 : -1
  return {
    x: { inputRange: [0, 1], outputRange: pass.fromLeft ? ends : ends.reverse() },
    y: sampled(33, (t) => ((pass.top + pass.rise * t + swoopAt(t)) / 100) * h),
    tilt: sampled(33, (t) => side * 4 * Math.sin(4 * Math.PI * t))
  }
}

/** O braço começa a girar um pouco antes de o presente sair da mão; o quadro dura meio segundo. */
const WINDUP = 0.15
const POSE = [0, 0.055, 0.45, 0.55]

/** Quando o Papai Noel jogando (1) entra no lugar do trenó comum (0), pelas horas dos arremessos. */
export function poseStops(tosses: number[], duration: number): Stops {
  const points = tosses.flatMap((toss) => POSE.map((step, i) => [(Math.max(0, toss - WINDUP) + step) / duration, i === 1 || i === 2 ? 1 : 0]))
  const all = [[0, 0], ...points, [1, 0]]
  return { inputRange: all.map(([at]) => at), outputRange: all.map(([, value]) => value) }
}

export interface GiftPath {
  left: number
  top: number
  x: Stops
  y: Stops
  /** Giro em graus. */
  turn: Stops
  scale: Stops
}

/** Quadros da queda: hora, x, y, giro e tamanho. */
type Frame = [at: number, x: number, y: number, turn: number, scale: number]

function fromFrames(left: number, top: number, frames: Frame[]): GiftPath {
  const column = (i: number): Stops => ({ inputRange: frames.map((f) => f[0]), outputRange: frames.map((f) => f[i]) })
  return { left, top, x: column(1), y: column(2), turn: column(3), scale: column(4) }
}

/** A mão do Papai Noel no quadro em que ele joga: 36% da largura para trás do meio e 27% da altura para cima. */
function handAt(toss: TossFrom, size: number, { w, h }: Stage): { left: number; top: number } {
  const sw = sleighWidth(w, false)
  const track = toss.f * (w + 1.5 * sw) - 1.25 * sw
  const center = track + sw / 2 - 0.36 * sw * toss.scale
  return {
    left: (toss.fromLeft ? center : w - center) - size / 2,
    top: ((toss.top + toss.rise * toss.f + toss.swoop) / 100) * h + 0.353 * sw * (0.5 - 0.272 * toss.scale) - size / 2
  }
}

/** O jogado sai num arco para trás e para cima, gira, perde o embalo e cai. */
function thrownPath(gift: Gift, toss: TossFrom, stage: Stage): GiftPath {
  const { left, top } = handAt(toss, gift.size, stage)
  const { sway, spin, tossX = 0 } = gift
  const vh = stage.h / 100
  return fromFrames(left, top, [
    [0, tossX * 0.15, -0.6 * vh, spin * -0.3, 0.7],
    [0.05, tossX * 0.75, -6 * vh, spin * -1.4, 1.08],
    [0.1, tossX, -2 * vh, spin * -1.8, 1],
    [0.52, tossX + sway, 48 * vh, spin * -0.6, 1],
    [1, tossX, stage.h + 90, spin, 1]
  ])
}

export function giftPath(gift: Gift, stage: Stage): GiftPath {
  if (gift.toss) return thrownPath(gift, gift.toss, stage)
  const top = gift.fromTop === undefined ? -90 : (gift.fromTop / 100) * stage.h
  return fromFrames((gift.left / 100) * stage.w, top, [
    [0, 0, 0, 0, 1],
    [0.5, gift.sway, stage.h * 0.52, gift.spin / 2, 1],
    [1, 0, stage.h + 90, gift.spin, 1]
  ])
}
