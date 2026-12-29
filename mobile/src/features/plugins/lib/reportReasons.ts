// Cópia do desktop (frontend/src/renderer/src/features/plugins/lib/reportReasons.ts): mantenha os dois iguais.
import type { PluginReportReason } from '../api/review'

/** Os motivos de denúncia de um plugin (iguais aos do backend). */
export const REPORT_REASONS: { id: PluginReportReason; label: string }[] = [
  { id: 'golpe', label: 'Parece golpe ou finge ser outra coisa' },
  { id: 'dados', label: 'Pede ou usa dados que não deveria' },
  { id: 'ofensivo', label: 'Tem conteúdo ofensivo' },
  { id: 'quebrado', label: 'Não funciona ou trava' },
  { id: 'outro', label: 'Outro motivo' }
]

export const reasonLabel = (reason: PluginReportReason): string =>
  REPORT_REASONS.find((r) => r.id === reason)?.label ?? 'Outro motivo'
