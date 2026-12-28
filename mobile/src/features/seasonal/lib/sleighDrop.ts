// Cópia do desktop (frontend/src/renderer/src/features/seasonal/lib/sleighDrop.ts): mantenha os dois iguais.
// Os presentes que o trenó comum solta ao cruzar a janela: o Papai Noel joga
// cada um para trás, por cima do ombro, na hora em que passa por ali. Puro: o
// sorteio vem de fora.

import type { FlybyPass } from './flyby'
import { giftWave, type Gift } from './giftDrop'

type Rand = () => number

/**
 * Largura do trenó em % da janela (natal-sleigh-track: clamp(11rem, 24vw,
 * 21rem); 24vw no tamanho comum). A travessia vai de -125% a 100vw + 25% da
 * largura dele (natal-fly), em linha reta.
 */
const SLEIGH = 24
const START = -1.25 * SLEIGH
const RUN = 100 + 1.5 * SLEIGH
/**
 * A mão que joga, no quadro treno-jogando.webp: 14% da largura do trenó a
 * partir da traseira (sobre o saco), menos meio presente; e quase no topo do
 * trenó, em % da janela.
 */
const HAND = 0.14 * SLEIGH - 2
const HAND_BELOW = 1
/** Para onde o presente é jogado (para trás do trenó), em px. */
const TOSS = 46
/** Os presentes saem entre 30% e 80% da travessia: o trenó já entrou e ainda não saiu. */
const FIRST = 0.3
const SPAN = 0.5
/** O trenó comum traz 1 ou 2 presentes de enfeite. */
const MAX_SLEIGH_GIFTS = 2

const tenth = (n: number): number => Math.round(n * 10) / 10

/**
 * De onde o presente sai, para o CSS achar a mão do Papai Noel com a largura
 * de verdade do trenó (natalShow.css, .natal-gift[data-sleigh]): o ponto da
 * travessia, o sentido e a altura, inclinação e tamanho da passagem.
 */
export interface TossFrom {
  f: number
  fromLeft: boolean
  top: number
  rise: number
  scale: number
  /** O sobe e desce do voo naquela hora, em vh (swoopAt). */
  swoop: number
}

/**
 * O sobe e desce do voo (natal-swoop: duas ondas por travessia) com o trenó a
 * `f` da travessia, em vh: -2,4 no alto, 2,4 embaixo.
 */
export function swoopAt(f: number): number {
  return Math.round(-2.4 * Math.cos(4 * Math.PI * f) * 10) / 10 || 0
}

/**
 * Onde sai o presente (borda esquerda dele, em % da janela) com o trenó a `f`
 * da travessia, no tamanho comum do trenó: da mão do Papai Noel, sobre o saco,
 * na traseira (voltando da direita, o trenó vira e ela fica à direita). Só a
 * conta aproximada: o CSS refaz com a largura de verdade (TossFrom).
 */
export function handLeft(pass: FlybyPass, f: number): number {
  const left = START + RUN * f
  return pass.fromLeft ? left + HAND : 100 - left - HAND - 4
}

/**
 * Os presentes que o trenó traz: cada um sai da mão num trecho da travessia
 * (um depois do outro), na altura do trenó naquela hora, jogado para trás.
 */
export function fromSleigh(gifts: Gift[], pass: FlybyPass, rand: Rand = Math.random): Gift[] {
  const slot = SPAN / Math.max(1, gifts.length)
  return gifts.map((gift, i) => {
    const f = FIRST + slot * (i + 0.2 + 0.6 * rand())
    const tossAt = Math.round(f * 1000) / 1000
    return {
      ...gift,
      left: tenth(handLeft(pass, f)),
      delay: tenth(f * pass.duration),
      fromTop: Math.round(pass.top + HAND_BELOW + pass.rise * f),
      tossX: pass.fromLeft ? -TOSS : TOSS,
      sleigh: true,
      toss: {
        f: tossAt,
        fromLeft: pass.fromLeft,
        top: pass.top,
        rise: pass.rise,
        scale: pass.scale,
        swoop: swoopAt(tossAt)
      }
    }
  })
}

/**
 * A leva do trenó comum: 1 ou 2 presentes de enfeite (quem conta é a leva do
 * servidor, que cai à parte); `firstId` numera a partir dali.
 */
export function sleighWave(pass: FlybyPass, rand: Rand = Math.random, firstId = 0): Gift[] {
  return fromSleigh(giftWave(rand, firstId).slice(0, MAX_SLEIGH_GIFTS), pass, rand)
}
