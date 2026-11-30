import Button from '../../../shared/ui/Button'
import IconButton from '../../../shared/ui/IconButton'
import { CheckIcon, TrashIcon } from '../../../shared/ui/icons'
import { optionMeta, sortOptions, type RankedOption, type SortMode } from '../lib/nameVote'
import type { NameVoteView } from '../api/nameVote'

interface Props {
  view: NameVoteView
  sort: SortMode
  busy: boolean
  onVote(id: string): void
  onUnvote(): void
  onRemove(id: string): void
}

function VoteButton({ option, mine, busy, onVote, onUnvote }: { option: RankedOption; mine: boolean } & Pick<Props, 'busy' | 'onVote' | 'onUnvote'>): React.JSX.Element {
  if (mine) {
    return (
      <Button variant="success" icon={CheckIcon} aria-pressed="true" aria-label={`Tirar meu voto de ${option.name}`} disabled={busy} onClick={onUnvote} className="shrink-0">
        Seu voto
      </Button>
    )
  }
  return (
    <Button variant="ghost" aria-pressed="false" aria-label={`Votar em ${option.name}`} disabled={busy} onClick={() => onVote(option.id)} className="shrink-0">
      Votar
    </Button>
  )
}

function Row({ option, view, ...actions }: { option: RankedOption } & Props): React.JSX.Element {
  const mine = view.my_vote === option.id
  return (
    <li className={`flex flex-col gap-2 rounded-lg border p-3 ${mine ? 'border-success/60 bg-success/10' : 'border-subtle bg-fg/[0.03]'}`}>
      <div className="flex items-center gap-3">
        <span className="w-5 shrink-0 text-right text-ds-xs font-semibold text-muted">{option.rank}º</span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="break-words text-ds-md font-semibold text-strong">{option.name}</span>
          <span className="text-ds-xs text-muted">{optionMeta(option, option.pct)}</span>
        </div>
        {view.can_moderate && (
          <IconButton icon={TrashIcon} label={`Remover ${option.name}`} variant="danger" size="sm" disabled={actions.busy} onClick={() => actions.onRemove(option.id)} />
        )}
        {!view.closed && <VoteButton option={option} mine={mine} {...actions} />}
      </div>
      <div aria-hidden="true" className="ml-8 h-1.5 overflow-hidden rounded-full bg-fg/[0.06]">
        <div className={`h-full rounded-full ${mine ? 'bg-success' : 'bg-fg/40'}`} style={{ width: `${option.pct}%` }} />
      </div>
    </li>
  )
}

/** Os nomes, com a barra de votos de cada um. */
function NameVoteList(props: Props): React.JSX.Element {
  const options = sortOptions(props.view.options, props.view.total, props.sort)
  return (
    <ul className="mt-2 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-contain pr-1 sm:max-h-80">
      {options.map((o) => (
        <Row key={o.id} option={o} {...props} />
      ))}
    </ul>
  )
}

export default NameVoteList
