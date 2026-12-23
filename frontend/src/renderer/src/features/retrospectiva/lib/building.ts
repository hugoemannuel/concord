import type { RetroStory } from '../api/retrospectiva'

const DAY_MS = 86_400_000
/** Com menos andares que isso o prédio encolhe em vez de esticar as janelas. */
const FULL_FLOORS = 5
const MIN_SCALE = 0.55

export interface Building {
  /** Um por dia, do primeiro ao último: acesa ou não. */
  windows: boolean[]
  columns: number
  /** Altura em relação ao prédio cheio (0 a 1). */
  scale: number
}

export function buildingFor(days: RetroStory['days']): Building {
  const active = new Set(days.active)
  const start = Date.parse(days.since)
  const windows = Array.from({ length: days.total }, (_, i) =>
    active.has(new Date(start + i * DAY_MS).toISOString().slice(0, 10))
  )
  const columns = Math.max(2, Math.round(Math.sqrt(days.total)))
  const floors = Math.ceil(days.total / columns)
  return { windows, columns, scale: Math.min(1, Math.max(MIN_SCALE, floors / FULL_FLOORS)) }
}
