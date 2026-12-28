import type { Spark } from './fireworks'

/** Uma faísca `ms` depois do estouro (o natal-spark do natalBurst.css); null antes de sair e depois de apagar. */
export function sparkFrame(spark: Spark, ms: number): { x: number; y: number; r: number; alpha: number } | null {
  const t = (ms - spark.delay) / spark.life
  if (t < 0 || t > 1) return null
  const out = Math.min(1, t / 0.65)
  const fade = Math.max(0, (t - 0.65) / 0.35)
  // Sai rápido e freia.
  const reach = spark.distance * (1 - (1 - out) ** 3)
  const angle = (spark.angle * Math.PI) / 180
  return { x: Math.cos(angle) * reach, y: Math.sin(angle) * reach + 28 * fade, r: (spark.size / 2) * (1 - 0.1 * out - 0.6 * fade), alpha: 1 - fade }
}
