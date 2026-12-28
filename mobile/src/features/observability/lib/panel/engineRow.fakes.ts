// Cópia do desktop (frontend/src/renderer/src/features/observability/lib/engine/engineRow.fakes.ts): mantenha os dois iguais.
import type { EngineRow } from '../../api/engineReport'

/** Uma linha do relatório para os testes. */
export const engineRow = (over: Partial<EngineRow> = {}): EngineRow => ({
  engine: 'nativo',
  key: '',
  lives: 40,
  people: 12,
  falls: 3,
  fps_ratio: 0.97,
  start_ms: 1840,
  codec_ms: 4.2,
  capture_ms: 2.1,
  convert_ms: 0.4,
  drop_capture_ratio: 0,
  drop_encode_ratio: 0.004,
  sent_ratio: 0.9,
  gaps: { ok: 0.8, parada: 0.1, rede: 0.1 },
  ...over
})
