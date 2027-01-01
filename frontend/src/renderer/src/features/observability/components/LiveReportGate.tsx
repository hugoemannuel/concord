import Button from '../../../shared/ui/Button'
import type { LiveReport } from '../api/observability'
import { useSharedLiveReport } from '../hooks/useSharedLiveReport'
import { ReportFilters } from './ReportFilters'

interface GateProps {
  days: number
  children: (report: LiveReport) => React.ReactNode
}

/** O relatório com o filtro por app e versão em cima (a aba Servidor não tem: a série do LiveKit é uma só). */
export function FilteredReportGate(props: GateProps): React.JSX.Element {
  const { state, filter, setFilter } = useSharedLiveReport(props.days)
  return (
    <>
      {state.status !== 'forbidden' && (
        <ReportFilters
          report={state.status === 'ready' ? state.report : null}
          filter={filter}
          onChange={setFilter}
        />
      )}
      <LiveReportGate {...props} />
    </>
  )
}

/** Busca o relatório das lives e mostra carregando, sem permissão ou erro; pronto, `children`. */
export function LiveReportGate({ days, children }: GateProps): React.JSX.Element {
  const { state, reload } = useSharedLiveReport(days)
  if (state.status === 'loading') return <p className="text-ds-sm text-muted">Carregando…</p>
  if (state.status === 'forbidden') {
    return <p className="text-ds-sm text-muted">Só os devs do Salinha veem esta página.</p>
  }
  if (state.status === 'error') {
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-ds-sm text-danger">Não foi possível carregar o painel.</p>
        <Button variant="ghost" onClick={reload}>
          Tentar de novo
        </Button>
      </div>
    )
  }
  return <>{children(state.report)}</>
}
