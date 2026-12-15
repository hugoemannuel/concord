// Presentes que caem de vez em quando no tema de Natal: de quanto em quanto
// tempo, quantos e por onde. Puro: o sorteio vem de fora.

type Rand = () => number

const between = (min: number, max: number, r: number): number => min + (max - min) * r
const MINUTE = 60_000

/** Quantos desenhos de presente existem (assets/natal/presente-N.webp). */
export const GIFT_ARTS = 4
/** No máximo três de cada vez: são clicáveis, então poucos. */
export const MAX_GIFTS = 3
/** Distância mínima entre dois presentes da mesma leva, em % da largura. */
const MIN_GAP = 12

/** A primeira leva vem em 1 a 2 minutos; as seguintes, de 2 a 5 minutos. */
export function giftDelay(first: boolean, rand: Rand = Math.random): number {
  const r = rand()
  return Math.round(first ? between(MINUTE, 2 * MINUTE, r) : between(2 * MINUTE, 5 * MINUTE, r))
}

export interface Gift {
  id: number
  /** Qual desenho (0 a GIFT_ARTS - 1). */
  art: number
  /** Posição horizontal, em % da janela. */
  left: number
  /** Lado em px (pequeno: é clicável, não pode cobrir muita coisa). */
  size: number
  /** Segundos de queda. */
  duration: number
  /** Segundos de espera antes de cair (a leva não cai toda junta). */
  delay: number
  /** Balanço lateral no meio da queda, em px. */
  sway: number
  /** Giro total durante a queda, em graus. */
  spin: number
}

/** Uma posição que não cai em cima das já sorteadas (tenta algumas vezes). */
function freeLeft(taken: number[], rand: Rand): number {
  let left = between(5, 92, rand())
  for (let tries = 0; tries < 12 && taken.some((t) => Math.abs(t - left) < MIN_GAP); tries++) {
    left = between(5, 92, rand())
  }
  if (taken.some((t) => Math.abs(t - left) < MIN_GAP)) left = (Math.max(...taken) + MIN_GAP - 5) % 87 + 5
  return Math.round(left * 10) / 10
}

/** Uma leva de 1 a 3 presentes; `firstId` numera a partir dali. */
export function giftWave(rand: Rand = Math.random, firstId = 0): Gift[] {
  const count = 1 + Math.min(MAX_GIFTS - 1, Math.floor(rand() * MAX_GIFTS))
  const taken: number[] = []
  return Array.from({ length: count }, (_, i) => {
    const left = freeLeft(taken, rand)
    taken.push(left)
    return {
      id: firstId + i,
      art: Math.min(GIFT_ARTS - 1, Math.floor(rand() * GIFT_ARTS)),
      left,
      size: Math.round(between(40, 54, rand())),
      duration: Math.round(between(9, 14, rand()) * 10) / 10,
      delay: Math.round(between(0, 3, rand()) * 10) / 10,
      sway: Math.round(between(-40, 40, rand())),
      spin: Math.round(between(-25, 25, rand()))
    }
  })
}
