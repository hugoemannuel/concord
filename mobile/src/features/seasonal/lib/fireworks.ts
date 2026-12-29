// Cópia do desktop (frontend/src/renderer/src/features/seasonal/lib/fireworks.ts): mantenha os dois iguais.
// Os fogos que saem de um presente estourado: faíscas em ondas, com posições
// fixas por semente (o desenho não muda a cada render). Quanto mais raro o
// presente, mais ondas, mais longe e por mais tempo. Puro.

import type { GiftKind } from './giftDrop'

/** Quantas cores de faísca (as cores ficam no CSS do tema de Natal). */
export const BURST_COLORS = 5
/** As cores do estouro dourado: ouro e branco. */
const GOLD = 1
const WHITE = 4

/** Uma onda de faíscas: quantas, quando sai (ms), até onde vai (px) e quanto vive (ms). */
interface Wave {
  count: number
  delay: number
  reach: [number, number]
  life: number
}

interface BurstShape {
  /** Quanto dura o estouro inteiro, em ms. */
  life: number
  /** Diâmetro das faíscas, em px. */
  size: [number, number]
  waves: Wave[]
}

const SHAPES: Record<GiftKind, BurstShape> = {
  comum: {
    life: 1300,
    size: [3, 7],
    waves: [
      { count: 18, delay: 0, reach: [30, 90], life: 900 },
      { count: 12, delay: 180, reach: [70, 130], life: 1120 }
    ]
  },
  raro: {
    life: 2000,
    size: [4, 9],
    waves: [
      { count: 24, delay: 0, reach: [40, 120], life: 1100 },
      { count: 18, delay: 170, reach: [100, 190], life: 1400 },
      { count: 14, delay: 380, reach: [160, 250], life: 1600 }
    ]
  },
  dourado: {
    life: 3000,
    size: [5, 11],
    waves: [
      { count: 30, delay: 0, reach: [50, 150], life: 1400 },
      { count: 26, delay: 160, reach: [130, 240], life: 1900 },
      { count: 22, delay: 360, reach: [210, 330], life: 2300 },
      { count: 20, delay: 620, reach: [290, 420], life: 2380 }
    ]
  }
}

/** Quanto o estouro fica em cena além das faíscas, à espera do número que o servidor devolve. */
export const GAIN_GRACE_MS = 700

/** Quanto duram as faíscas de cada raridade, em ms. */
export const burstLife = (kind: GiftKind): number => SHAPES[kind].life

export interface Spark {
  /** Direção em graus (0 = direita, sentido horário). */
  angle: number
  /** Até onde vai, em px. */
  distance: number
  /** Diâmetro em px. */
  size: number
  /** Índice da cor (0 a BURST_COLORS - 1). */
  color: number
  /** ms até sair. */
  delay: number
  /** ms de vida. */
  life: number
}

/** Gerador com semente: o mesmo presente estoura sempre igual. */
function seeded(seed: number): () => number {
  let state = (Math.abs(Math.floor(seed)) % 2147483647) * 48271 + 20261225
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648
    return state / 2147483648
  }
}

export function burstParticles(seed: number, kind: GiftKind = 'comum'): Spark[] {
  const rand = seeded(seed)
  const shape = SHAPES[kind]
  const [min, max] = shape.size
  const sparks = shape.waves.flatMap((wave) =>
    Array.from({ length: wave.count }, (_, i) => ({
      angle: Math.round((360 / wave.count) * (i + rand() * 0.8)),
      distance: Math.round(wave.reach[0] + rand() * (wave.reach[1] - wave.reach[0])),
      size: Math.round(min + rand() * (max - min)),
      color: (i + Math.floor(rand() * BURST_COLORS)) % BURST_COLORS,
      delay: wave.delay,
      life: Math.round(wave.life * (0.8 + rand() * 0.2))
    }))
  )
  if (kind === 'dourado') {
    sparks.forEach((spark, i) => (spark.color = i % 3 === 0 ? WHITE : GOLD))
    return sparks
  }
  // Toda cor aparece, qualquer que seja a semente.
  sparks.slice(0, BURST_COLORS).forEach((spark, color) => (spark.color = color))
  return sparks
}
