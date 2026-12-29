import type { ReportItem } from '../../reports/api/reports'

/** Em quem a ação cai, para a confirmação: "Bia (@bia)"; '' quando o servidor não mandou o nome. */
export function accountLine(report: Pick<ReportItem, 'reported_name' | 'reported_username'>): string {
  const handle = report.reported_username ? `@${report.reported_username}` : ''
  if (!report.reported_name) return handle
  return handle ? `${report.reported_name} (${handle})` : report.reported_name
}
