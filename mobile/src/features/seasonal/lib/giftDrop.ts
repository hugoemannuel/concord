// Cópia do desktop (frontend/src/renderer/src/features/seasonal/lib/giftDrop.ts): mantenha os dois iguais.
// Presentes que caem de vez em quando no tema de Natal: de quanto em quanto
// tempo, quantos e por onde. Puro: o sorteio vem de fora.

import type { FlybyPass } from './flyby'
import type { TossFrom } from './sleighDrop'

type Rand = () => number

const between = (min: number, max: number, r: number): number => min + (max - min) * r
const MINUTE = 60_000

/** Quantos desenhos de presente comum existem (assets/natal/presente-N.webp). */
export const GIFT_ARTS = 4
/** No máximo três de cada vez: são clicáveis, então poucos. */
export const MAX_GIFTS = 3
/** Distância mínima entre dois presentes da mesma leva, em % da largura. */
const MIN_GAP = 12

/**
 * A raridade do presente. Quem decide é o servidor (internal/natal): o raro
 * vale 3 e o dourado, que só o Papai Noel dourado traz, vale 10.
 */
export type GiftKind = 'comum' | 'raro' | 'dourado'

/** O que o servidor manda de cada presente da leva. */
export interface GiftSpec {
  id: string
  kind: GiftKind
}

/** Lado em px de cada raridade: quanto mais raro, maior (e ainda pequeno: é clicável). */
const SIZES: Record<GiftKind, [number, number]> = { comum: [40, 54], raro: [58, 66], dourado: [72, 80] }

/** A primeira leva vem em 1 a 2 minutos; as seguintes, de 2 a 5 minutos. */
export function giftDelay(first: boolean, rand: Rand = Math.random): number {
  const r = rand()
  return Math.round(first ? between(MINUTE, 2 * MINUTE, r) : between(2 * MINUTE, 5 * MINUTE, r))
}

export interface Gift {
  id: number
  kind: GiftKind
  /** O id do presente no servidor; sem ele o presente é só enfeite e não conta. */
  serverId?: string
  /** Qual desenho (0 a GIFT_ARTS - 1); só o comum tem mais de um. */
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
  /** De que altura sai, em % da janela (o dourado sai do trenó); sem ele, de cima. */
  fromTop?: number
  /** Jogado pelo Papai Noel do trenó comum (sleighDrop.ts): enfeite, à parte das levas. */
  sleigh?: boolean
  /** Quanto o Papai Noel joga o presente para trás antes de ele cair, em px. */
  tossX?: number
  /** De onde o Papai Noel joga (o CSS acha a mão dele com a largura do trenó). */
  toss?: TossFrom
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

/** Um presente caindo de cima, longe dos que já foram sorteados na leva. */
function drop(id: number, kind: GiftKind, taken: number[], rand: Rand): Gift {
  const left = freeLeft(taken, rand)
  taken.push(left)
  const [min, max] = SIZES[kind]
  return {
    id,
    kind,
    art: Math.min(GIFT_ARTS - 1, Math.floor(rand() * GIFT_ARTS)),
    left,
    size: Math.round(between(min, max, rand())),
    duration: Math.round(between(9, 14, rand()) * 10) / 10,
    delay: Math.round(between(0, 3, rand()) * 10) / 10,
    sway: Math.round(between(-40, 40, rand())),
    spin: Math.round(between(-25, 25, rand()))
  }
}

/** Uma leva de enfeite, de 1 a 3 presentes comuns; `firstId` numera a partir dali. */
export function giftWave(rand: Rand = Math.random, firstId = 0): Gift[] {
  const count = 1 + Math.min(MAX_GIFTS - 1, Math.floor(rand() * MAX_GIFTS))
  const taken: number[] = []
  return Array.from({ length: count }, (_, i) => drop(firstId + i, 'comum', taken, rand))
}

/** A leva que o servidor mandou: cada presente com o id e a raridade dele. */
export function giftsFrom(specs: GiftSpec[], rand: Rand = Math.random, firstId = 0): Gift[] {
  const taken: number[] = []
  return specs.slice(0, MAX_GIFTS).map((spec, i) => ({ ...drop(firstId + i, spec.kind, taken, rand), serverId: spec.id }))
}

/** O saco de presentes fica um pouco abaixo do topo do trenó, em % da janela. */
const SACK_BELOW = 4

/**
 * O presente dourado que o Papai Noel dourado solta. Quem dispara espera o
 * trenó chegar ao meio da travessia: o presente sai do saco, que vai atrás
 * (à esquerda do meio para quem vai para a direita), e cai devagar.
 */
export function goldenDrop(spec: GiftSpec, pass: FlybyPass, rand: Rand = Math.random, id = 0): Gift {
  const [min, max] = SIZES.dourado
  return {
    id,
    kind: 'dourado',
    serverId: spec.id,
    art: 0,
    left: Math.round((pass.fromLeft ? between(35, 39, rand()) : between(58, 62, rand())) * 10) / 10,
    size: Math.round(between(min, max, rand())),
    duration: Math.round(between(10, 12, rand()) * 10) / 10,
    delay: 0,
    sway: Math.round(between(-30, 30, rand())),
    spin: Math.round(between(-18, 18, rand())),
    fromTop: Math.round(pass.top + SACK_BELOW + pass.rise / 2)
  }
}
