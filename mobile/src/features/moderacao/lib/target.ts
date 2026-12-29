// Cópia do desktop (frontend/src/renderer/src/features/moderacao/lib/target.ts): mantenha os dois iguais.
import type { ReportItem } from '../../reports/api/reports'

interface ActionLabels {
  notice: string
  suspend: string
  ban: string
  /** A conta que responderia pela denúncia foi apagada. */
  gone: string
}

const PERSON: ActionLabels = {
  notice: 'Avisar a pessoa',
  suspend: 'Suspender',
  ban: 'Banir',
  gone: 'A conta denunciada não existe mais.'
}

/** Na denúncia de servidor, quem responde é o dono (ADR 0147). */
const OWNER: ActionLabels = {
  notice: 'Avisar o dono',
  suspend: 'Suspender o dono',
  ban: 'Banir o dono',
  gone: 'O dono do servidor não tem mais conta.'
}

export const actionLabels = (report: ReportItem): ActionLabels =>
  report.target_type === 'server' ? OWNER : PERSON

/** Deixa claro em quem a ação cai quando o denunciado é um servidor. */
export function ownerNote(report: ReportItem): string | null {
  if (report.target_type !== 'server') return null
  const handle = report.reported_username ? ` (@${report.reported_username})` : ''
  const owner = report.reported_name ? `: ${report.reported_name}${handle}` : ''
  return `Esta denúncia é do servidor. As ações abaixo valem para a conta do dono${owner}.`
}
