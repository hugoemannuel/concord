import type { EndpointDetail } from '../../api/apmTypes'
import { formatCount, formatPct } from '../../lib/apmFormat'
import { statusName } from '../../lib/apmNames'
import { errorsWithoutStatus } from '../../lib/routeDetail'
import { ScrollTable } from '../../../../shared/ui/ScrollTable'

/** Os erros da rota, um status por linha. */
export function StatusList({ detail }: { detail: EndpointDetail }): React.JSX.Element {
  if (detail.errors === 0) {
    return (
      <p className="rounded-lg bg-surface p-3 text-ds-sm text-muted">Nenhum erro neste período.</p>
    )
  }
  const share = (count: number): string => formatPct((count / Math.max(1, detail.requests)) * 100)
  const unknown = errorsWithoutStatus(detail)
  return (
    <ScrollTable
      head={['Resposta', 'O que é', 'De quem', 'Pedidos', 'Parte dos pedidos']}
      label="Erros por tipo de resposta"
    >
      {detail.statuses.map((s) => (
        <tr key={s.status}>
          <td className="text-strong">{s.status}</td>
          <td>{statusName(s.status)}</td>
          <td>{s.status >= 500 ? 'Falha do servidor' : 'Pedido recusado'}</td>
          <td>{formatCount(s.count)}</td>
          <td>{share(s.count)}</td>
        </tr>
      ))}
      {unknown > 0 && (
        <tr>
          <td>—</td>
          <td colSpan={2}>Sem detalhe (medição antiga)</td>
          <td>{formatCount(unknown)}</td>
          <td>{share(unknown)}</td>
        </tr>
      )}
    </ScrollTable>
  )
}
