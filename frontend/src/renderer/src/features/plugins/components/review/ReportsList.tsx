import Button from '../../../../shared/ui/Button'
import type { PluginReport } from '../../api/review'
import { useAction } from '../../hooks/useAction'
import { reasonLabel } from '../../lib/reportReasons'
import { usePluginReviewStore } from '../../store/pluginReviewStore'

/** Denúncias em aberto. "Resolver" fecha todas do mesmo plugin. */
export default function ReportsList({
  reports,
  onFind
}: {
  reports: PluginReport[]
  /** Procura o plugin denunciado, para olhar e decidir. */
  onFind: (name: string) => void
}): React.JSX.Element {
  const { busy, run } = useAction()
  if (reports.length === 0) return <p className="text-ds-sm text-muted">Nenhuma denúncia em aberto.</p>
  return (
    <ul className="flex flex-col gap-3">
      {reports.map((r) => (
        <li key={r.id} className="flex flex-col gap-2 rounded-xl border border-subtle bg-surface p-4">
          <p className="break-words text-ds-sm font-semibold text-strong">
            {r.plugin_name} <span className="font-normal text-muted">versão {r.version}</span>
          </p>
          <p className="text-ds-sm text-normal">{reasonLabel(r.reason)}</p>
          {r.details && <p className="whitespace-pre-wrap break-words text-ds-sm text-secondary">{r.details}</p>}
          <p className="text-ds-xs text-muted">Denúncia de @{r.reporter_username}</p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => onFind(r.plugin_name)}>
              Procurar o plugin
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => run(() => usePluginReviewStore.getState().resolveReports(r.plugin_id))}
            >
              Marcar como resolvida
            </Button>
          </div>
        </li>
      ))}
    </ul>
  )
}
