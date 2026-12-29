/** Faixa do medidor: -60 dB (vazio) a 0 dB (cheio), como no desktop. */
const FLOOR_DB = -60

/** Volume do microfone em dB -> 0 a 1 para a barra. */
export function micLevel(db: number | undefined): number {
  if (db === undefined || !Number.isFinite(db)) return 0
  return Math.min(1, Math.max(0, (db - FLOOR_DB) / -FLOOR_DB))
}
