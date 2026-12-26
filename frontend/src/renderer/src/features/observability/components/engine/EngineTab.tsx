import Button from '../../../../shared/ui/Button'
import { Skeleton, SkeletonRegion } from '../../../../shared/ui/skeleton/Skeleton'
import type { EngineReport } from '../../api/engine/engineReport'
import { useEngineReport, type EngineReportState } from '../../hooks/engine/useEngineReport'
import { Empty } from '../Panel'
import { EngineComparison } from './EngineComparison'
import { EngineNotes } from './EngineNotes'
import { EngineTable } from './EngineTable'

function EngineSkeleton(): React.JSX.Element {
  return (
    <SkeletonRegion label="Carregando motores da live…" className="flex flex-col gap-6">
      <Skeleton className="h-4 w-48 max-w-full" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-64 rounded-lg" />
        <Skeleton className="h-64 rounded-lg" />
      </div>
      <Skeleton className="h-32 rounded-lg" />
    </SkeletonRegion>
  )
}

function EngineReportView({ report }: { report: EngineReport }): React.JSX.Element {
  return (
    <>
      <p className="text-ds-sm text-muted">
        Só lives do app no Windows. O fps entregue não conta tela parada nem jogo que manda menos
        quadros que o escolhido.
      </p>
      {report.engines.length === 0 ? (
        <Empty>Nenhuma live do app no Windows no período.</Empty>
      ) : (
        <EngineComparison rows={report.engines} />
      )}
      <EngineNotes notes={report.notes} />
      <EngineTable title="Por codificador" column="Codificador" rows={report.encoders} />
      <EngineTable title="Por placa de vídeo" column="Placa" rows={report.gpus} />
      <EngineTable title="Por versão do app" column="Versão" rows={report.versions} />
    </>
  )
}

export function EngineTabBody({
  state,
  onRetry
}: {
  state: EngineReportState
  onRetry: () => void
}): React.JSX.Element {
  if (state.status === 'loading') return <EngineSkeleton />
  if (state.status === 'forbidden') return <p className="text-ds-sm text-muted">Só para devs.</p>
  if (state.status === 'error') {
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-ds-sm text-danger">Não foi possível carregar os motores da live.</p>
        <Button variant="ghost" onClick={onRetry}>
          Tentar de novo
        </Button>
      </div>
    )
  }
  return <EngineReportView report={state.report} />
}

/**
 * Aba "Motor da live" (só devs): motor nativo e Chromium lado a lado, por que as lives
 * caíram ou perderam fps, e cada codificador, placa e versão. Ver
 * docs/adr/0136-observabilidade-do-motor-da-live.md.
 */
export default function EngineTab({ days }: { days: number }): React.JSX.Element {
  const { state, reload } = useEngineReport(days)
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <EngineTabBody state={state} onRetry={reload} />
    </div>
  )
}
