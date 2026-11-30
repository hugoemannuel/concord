import Button from '../../../shared/ui/Button'
import type { NameVoteView } from '../api/nameVote'
import { countLabel, formatDeadlineLong, formatDeadlineShort, type SortMode } from '../lib/nameVote'
import NameVoteList from './NameVoteList'
import SuggestNameField from './SuggestNameField'

export interface NameVoteContentProps {
  view: NameVoteView
  sort: SortMode
  message: string | null
  busy: boolean
  draft: string
  onDraft(value: string): void
  onSuggest(): void
  onVote(id: string): void
  onUnvote(): void
  onRemove(id: string): void
  onSort(mode: SortMode): void
  onClose(): void
}

export const NAME_VOTE_TITLE_ID = 'votacao-nome-titulo'

function StatusPill({ view }: { view: NameVoteView }): React.JSX.Element {
  return (
    <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-fg/[0.07] px-2.5 py-1 text-ds-xs font-semibold text-normal">
      <span aria-hidden="true" className={`size-1.5 rounded-full ${view.closed ? 'bg-fg/40' : 'bg-success'}`} />
      {view.closed ? 'Votação encerrada' : `Votação aberta até ${formatDeadlineLong(view.ends_at)}`}
    </span>
  )
}

const SORTS: { mode: SortMode; label: string }[] = [
  { mode: 'top', label: 'Mais votados' },
  { mode: 'new', label: 'Mais novos' }
]

function SortToggle({ sort, onSort }: Pick<NameVoteContentProps, 'sort' | 'onSort'>): React.JSX.Element {
  return (
    <div role="group" aria-label="Ordenar nomes" className="inline-flex gap-0.5 rounded-lg bg-fg/5 p-0.5">
      {SORTS.map(({ mode, label }) => (
        <button
          key={mode}
          type="button"
          aria-pressed={sort === mode}
          onClick={() => onSort(mode)}
          className={`focus-ring min-h-8 rounded-md px-2.5 text-ds-xs font-semibold ${sort === mode ? 'bg-accent text-strong' : 'text-muted hover:text-normal'}`}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

function Footer({ view, onClose }: Pick<NameVoteContentProps, 'view' | 'onClose'>): React.JSX.Element {
  const voted = Boolean(view.my_vote)
  const note = view.closed
    ? null
    : voted
      ? `Você pode trocar o voto até ${formatDeadlineShort(view.ends_at)}.`
      : 'Dá para voltar aqui pelas Novidades.'
  return (
    <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
      {note && <span className="text-center text-ds-xs text-muted sm:text-left">{note}</span>}
      <Button variant={voted || view.closed ? 'secondary' : 'ghost'} className="w-full sm:ml-auto sm:w-auto" onClick={onClose}>
        {voted || view.closed ? 'Pronto' : 'Votar depois'}
      </Button>
    </div>
  )
}

/** Corpo do modal da votação do nome (sem o Modal: testável sem DOM). */
export function NameVoteContent(props: NameVoteContentProps): React.JSX.Element {
  const { view } = props
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <StatusPill view={view} />
      <h2 id={NAME_VOTE_TITLE_ID} className="mt-3 text-ds-lg font-semibold text-strong">
        Qual vai ser o novo nome da Salinha?
      </h2>
      <p className="mt-2 text-ds-sm text-muted">
        Vamos lançar a Salinha oficialmente! Como já existe outro app com esse nome, estamos chamando todo
        mundo para ajudar a escolher o novo. Vote no que você mais curtir ou sugira o seu: toda sugestão entra
        na lista para todo mundo votar.
      </p>
      {!view.closed && (
        <SuggestNameField draft={props.draft} message={props.message} busy={props.busy} onDraft={props.onDraft} onSuggest={props.onSuggest} />
      )}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <span className="text-ds-xs font-semibold text-muted">{countLabel(view)}</span>
        <SortToggle sort={props.sort} onSort={props.onSort} />
      </div>
      <NameVoteList view={view} sort={props.sort} busy={props.busy} onVote={props.onVote} onUnvote={props.onUnvote} onRemove={props.onRemove} />
      <Footer view={view} onClose={props.onClose} />
    </div>
  )
}
