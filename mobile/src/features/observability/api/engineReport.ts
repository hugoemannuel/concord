// Cópia do desktop (frontend/src/renderer/src/features/observability/api/engine/engineReport.ts): mantenha os dois iguais.
import { request } from '../../../shared/api/client'

// Motor nativo × Chromium, só das lives do app no Windows (backend: internal/liveobs,
// GET /obs/engine; só devs; docs/adr/0136). null = não medido.

/** Como foi cada parte do tempo medido (engineGapSQL no backend). */
export type EngineGap = 'ok' | 'parada' | 'fonte' | 'captura' | 'encoder' | 'rede' | 'outro'

/** As lives de um grupo (encoder, placa, versão ou todas) num motor. */
export interface EngineRow {
  engine: string
  key: string
  lives: number
  people: number
  /** As que o motor nativo não segurou. */
  falls: number
  /** fps entregue ÷ escolhido (0–1), sem a tela parada nem a fonte lenta. */
  fps_ratio: number | null
  start_ms: number | null
  codec_ms: number | null
  capture_ms: number | null
  convert_ms: number | null
  drop_capture_ratio: number | null
  drop_encode_ratio: number | null
  /** Banda enviada ÷ pedida ao codificador. */
  sent_ratio: number | null
  /** Fração do tempo medido (0–1). */
  gaps: Partial<Record<EngineGap, number>>
}

/** Quantas lives e pessoas tiveram o mesmo motivo. */
export interface EngineNote {
  type: string
  what: string
  reason: string
  lives: number
  people: number
}

export interface EngineReport {
  from: string
  to: string
  engines: EngineRow[]
  encoders: EngineRow[]
  gpus: EngineRow[]
  versions: EngineRow[]
  notes: EngineNote[]
}

export function fetchEngineReport(days: number): Promise<EngineReport> {
  return request<EngineReport>(`/obs/engine?days=${days}`)
}
