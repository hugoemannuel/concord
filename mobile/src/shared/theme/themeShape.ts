// Cantos e densidade de um tema próprio nos tokens de medida (o shapeCss do desktop). Puro.

/** Quanto o espaçamento encolhe ou cresce; o alvo de toque (MIN_TOUCH) nunca muda. */
const DENSITY: Record<string, number> = { compact: 0.9, normal: 1, comfortable: 1.1 }

const scaled = <K extends string>(sizes: Record<K, number>, factor: number): Record<K, number> =>
  Object.fromEntries(Object.entries<number>(sizes).map(([name, size]) => [name, Math.round(size * factor)])) as Record<K, number>

export const spacingFor = <K extends string>(base: Record<K, number>, density = 'normal'): Record<K, number> => scaled(base, DENSITY[density] ?? 1)

/** `percent`: 0 = retos, 100 = padrão, 200 = bem redondos. */
export const radiusFor = <K extends string>(base: Record<K, number>, percent = 100): Record<K, number> => scaled(base, percent / 100)
