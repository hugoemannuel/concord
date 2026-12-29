// Cópia do desktop (frontend/src/renderer/src/features/moderacao/hooks/useReportCase.ts): mantenha os dois iguais.
import { useEffect, useState } from 'react'
import type { ReportItem } from '../../reports/api/reports'
import { fetchCase, type ReportCase } from '../api/moderacao'

/** O histórico, a punição e os servidores da pessoa. Recarrega quando a fila muda (o objeto da denúncia é novo). */
export function useReportCase(report: ReportItem, enabled: boolean): { data: ReportCase | null; failed: boolean } {
  const [data, setData] = useState<ReportCase | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!enabled) return
    let alive = true
    fetchCase(report.id)
      .then((c) => {
        if (!alive) return
        setData(c)
        setFailed(false)
      })
      .catch(() => alive && setFailed(true))
    return () => {
      alive = false
    }
  }, [report, enabled])
  return { data, failed }
}
