// Os fogos que saem de um presente estourado: faíscas em duas ondas, com
// posições fixas por semente (o desenho não muda a cada render). Puro.

/** Quantas cores de faísca (as cores ficam no CSS do tema de Natal). */
export const BURST_COLORS = 5
/** Quanto dura o estouro inteiro, em ms. */
export const BURST_MS = 1300

const FIRST_WAVE = 18
const SECOND_WAVE = 12
/** A segunda onda sai um pouco depois, mais curta e mais larga. */
const SECOND_DELAY = 180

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

export function burstParticles(seed: number): Spark[] {
  let state = (Math.abs(Math.floor(seed)) % 2147483647) * 48271 + 20261225
  const rand = (): number => {
    state = (state * 1103515245 + 12345) % 2147483648
    return state / 2147483648
  }
  const wave = (count: number, delay: number, reach: [number, number], life: number): Spark[] =>
    Array.from({ length: count }, (_, i) => ({
      angle: Math.round((360 / count) * (i + rand() * 0.8)),
      distance: Math.round(reach[0] + rand() * (reach[1] - reach[0])),
      size: Math.round(3 + rand() * 4),
      color: (i + Math.floor(rand() * BURST_COLORS)) % BURST_COLORS,
      delay,
      life: Math.round(life * (0.8 + rand() * 0.2))
    }))
  const sparks = [
    ...wave(FIRST_WAVE, 0, [30, 90], 900),
    ...wave(SECOND_WAVE, SECOND_DELAY, [70, 130], BURST_MS - SECOND_DELAY)
  ]
  // Toda cor aparece, qualquer que seja a semente.
  sparks.slice(0, BURST_COLORS).forEach((spark, color) => (spark.color = color))
  return sparks
}
