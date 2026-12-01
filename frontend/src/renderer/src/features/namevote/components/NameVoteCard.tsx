import Button from '../../../shared/ui/Button'
import type { NameVoteView } from '../api/nameVote'
import { countLabel, formatDeadlineLong, sortOptions } from '../lib/nameVote'
import { useNameVoteStore } from '../store/nameVoteStore'

const TOP = 3

/** Card no topo das Novidades: a votação continua achável depois do modal. */
export function NameVoteCardView({
  view,
  onOpen,
  action = 'Ver votação e sugerir'
}: {
  view: NameVoteView
  onOpen(): void
  /** Texto do botão (no convite da DM, "Votar ou sugerir"). */
  action?: string
}): React.JSX.Element {
  const top = sortOptions(view.options, view.total, 'top').slice(0, TOP)
  return (
    <section aria-labelledby="card-votacao-nome" className="flex flex-col gap-3 rounded-xl border border-strong bg-fg/[0.03] p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="card-votacao-nome" className="text-ds-lg font-bold text-strong">
          Votação do novo nome da Salinha
        </h2>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-fg/[0.07] px-2 py-0.5 text-ds-xs font-semibold text-normal">
          <span aria-hidden="true" className={`size-1.5 rounded-full ${view.closed ? 'bg-fg/40' : 'bg-success'}`} />
          {view.closed ? 'encerrada' : `aberta até ${formatDeadlineLong(view.ends_at)}`}
        </span>
      </div>
      <p className="text-ds-sm text-muted">{countLabel(view)}</p>
      {top.length > 0 && (
        <ol className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {top.map((o) => (
            <li key={o.id} className="flex flex-col gap-1 rounded-lg bg-fg/[0.04] px-3 py-2">
              <span className="text-ds-xs text-muted">
                {o.rank}º · {o.pct}%
              </span>
              <span className="break-words text-ds-md font-semibold text-strong">{o.name}</span>
            </li>
          ))}
        </ol>
      )}
      <Button variant="secondary" className="w-full sm:ml-auto sm:w-auto" onClick={onOpen}>
        {action}
      </Button>
    </section>
  )
}

/** Some quando não há votação ligada. */
function NameVoteCard(): React.JSX.Element | null {
  const view = useNameVoteStore((s) => s.view)
  const show = useNameVoteStore((s) => s.show)
  if (!view) return null
  return <NameVoteCardView view={view} onOpen={show} />
}

export default NameVoteCard
