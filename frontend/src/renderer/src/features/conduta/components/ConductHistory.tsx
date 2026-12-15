import { AlertCircleIcon } from '../../../shared/ui/icons'
import type { ConductHistoryEntry } from '../api/conduta'
import { actionLabel, historyLimitNote, historyWarning, recordDate } from '../lib/conductText'
import { useRequestHistory, type HistoryState } from '../hooks/useRequestHistory'
import ProofThumb from './ProofThumb'

function Entry({ serverId, entry }: { serverId: string; entry: ConductHistoryEntry }): React.JSX.Element {
  return (
    <li className="flex flex-col gap-2 border-t border-subtle pt-3 first:border-t-0 first:pt-0">
      <p className="text-ds-xs text-muted">
        <b className="font-semibold text-strong">{actionLabel(entry.action)}</b> em{' '}
        <b className="font-semibold text-normal">{entry.server_name}</b> · {recordDate(entry.created_at)}
      </p>
      <p className="whitespace-pre-wrap break-words text-ds-sm text-normal">{entry.reason}</p>
      {entry.proof_ids.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Provas">
          {entry.proof_ids.map((id, i) => (
            <li key={id}>
              <ProofThumb serverId={serverId} proofId={id} index={i} />
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}

/** O corpo do histórico conforme o carregamento (sem efeitos: testável). */
export function HistoryBody({
  serverId,
  state,
  count
}: {
  serverId: string
  state: HistoryState
  count: number
}): React.JSX.Element {
  if (state.status === 'loading') return <p className="text-ds-xs text-muted">Carregando o histórico…</p>
  if (state.status === 'failed') return <p className="text-ds-xs text-danger">Não foi possível carregar o histórico.</p>
  if (state.entries.length === 0) return <p className="text-ds-xs text-muted">Nenhum registro visível agora.</p>
  const note = historyLimitNote(count, state.entries.length)
  return (
    <>
      <ul className="flex flex-col gap-3">
        {state.entries.map((e) => (
          <Entry key={e.id} serverId={serverId} entry={e} />
        ))}
      </ul>
      {note && <p className="text-ds-xs text-muted">{note}</p>}
    </>
  )
}

/**
 * Aparece sozinho na análise do pedido de entrada de quem tem registro de má
 * conduta: de que servidor, quando, o motivo e as provas (ADR 0100).
 */
function ConductHistory({
  serverId,
  requestId,
  count
}: {
  serverId: string
  requestId: string
  count: number
}): React.JSX.Element {
  const state = useRequestHistory(serverId, requestId)
  return (
    <section className="flex w-full flex-col gap-3 rounded-lg border border-warning/40 bg-warning/10 p-3">
      <header className="flex items-start gap-2 text-warning">
        <AlertCircleIcon size={16} className="mt-0.5 shrink-0" />
        <span className="min-w-0">
          <span className="block text-ds-sm font-semibold">{historyWarning(count)}</span>
          <span className="block text-ds-xs text-secondary">
            Veja quem registrou e quando antes de decidir. A pessoa não é avisada de que você viu.
          </span>
        </span>
      </header>
      <HistoryBody serverId={serverId} state={state} count={count} />
    </section>
  )
}

export default ConductHistory
