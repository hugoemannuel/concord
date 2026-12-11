// Partes do cartão da proposta (ProposalCard): capa, votos e rodapé.
import type { Proposal, ProposalImage } from '../api/proposals'
import { proposalImageSrc, timeLeftLabel, yesPercent } from '../lib/proposals'
import Avatar from '../../../shared/ui/Avatar'
import Button from '../../../shared/ui/Button'
import { ChatBubbleIcon, CheckIcon, XIcon } from '../../../shared/ui/icons'

/** Os controles de dentro do card não abrem o modal. */
export const stopPropagation = (e: React.SyntheticEvent): void => e.stopPropagation()

/** Atributos do card clicável; o clone do arrasto não é interativo. */
export function cardInteraction(
  overlay: boolean,
  title: string,
  onOpen: () => void
): React.HTMLAttributes<HTMLElement> {
  if (overlay) return { 'aria-hidden': true }
  return {
    role: 'button',
    tabIndex: 0,
    'aria-label': `Abrir proposta: ${title}`,
    onClick: onOpen,
    onKeyDown: (e) => {
      if (e.target !== e.currentTarget) return
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        onOpen()
      }
    }
  }
}

/** Primeira imagem como capa e "+N" das outras. */
export function ProposalCover({ images }: { images: ProposalImage[] }): React.JSX.Element | null {
  const first = images[0]
  if (!first) return null
  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-md bg-input">
      <img
        src={proposalImageSrc(first.url)}
        alt=""
        loading="lazy"
        draggable={false}
        className="h-full w-full object-cover"
      />
      {images.length > 1 && (
        <span className="absolute bottom-1 right-1 rounded-full bg-black/70 px-1.5 py-0.5 text-ds-xxs font-semibold text-white on-media">
          +{images.length - 1}
        </span>
      )}
    </div>
  )
}

/** Barra de sim × não com a contagem e, em votação, o prazo; some sem votos fora da votação. */
export function ProposalVoteBar({
  proposal: p,
  now
}: {
  proposal: Proposal
  now: number
}): React.JSX.Element | null {
  const total = p.yes_votes + p.no_votes
  if (p.status !== 'voting' && total === 0) return null
  const percent = yesPercent(p)
  return (
    <div className="flex flex-col gap-1.5">
      <div
        className="flex h-1 overflow-hidden rounded-full bg-fg/10"
        role="img"
        aria-label={`${p.yes_votes} sim e ${p.no_votes} não`}
      >
        <div className="bg-success transition-all" style={{ width: `${percent}%` }} />
        <div
          className="bg-danger transition-all"
          style={{ width: total === 0 ? '0%' : `${100 - percent}%` }}
        />
      </div>
      <div className="flex justify-between gap-2 text-ds-xs text-muted">
        <span>
          <span className="font-semibold text-success">{p.yes_votes}</span> sim ·{' '}
          <span className="font-semibold text-danger">{p.no_votes}</span> não
        </span>
        {p.status === 'voting' && (
          <span className="shrink-0 text-warning">
            {timeLeftLabel(p.voting_ends_at, now)} restantes
          </span>
        )}
      </div>
    </div>
  )
}

/** Sim / Não; votar de novo no mesmo tira o voto. */
export function ProposalVoteButtons({
  myVote,
  busy,
  onVote,
  onRemoveVote
}: {
  myVote: Proposal['my_vote']
  busy: boolean
  onVote: (approve: boolean) => void
  onRemoveVote: () => void
}): React.JSX.Element {
  return (
    <div className="grid grid-cols-2 gap-2" onClick={stopPropagation}>
      <Button
        variant={myVote === true ? 'success' : 'ghost'}
        size="sm"
        icon={CheckIcon}
        disabled={busy}
        aria-pressed={myVote === true}
        onClick={() => (myVote === true ? onRemoveVote() : onVote(true))}
      >
        Sim
      </Button>
      <Button
        variant={myVote === false ? 'danger' : 'ghost'}
        size="sm"
        icon={XIcon}
        disabled={busy}
        aria-pressed={myVote === false}
        onClick={() => (myVote === false ? onRemoveVote() : onVote(false))}
      >
        Não
      </Button>
    </div>
  )
}

/** Rodapé: autor, comentários, número da issue e quem está desenvolvendo. */
export function ProposalFooter({
  proposal: p,
  meId,
  interactive
}: {
  proposal: Proposal
  meId: string | null
  /** O clone do arrasto não leva link. */
  interactive: boolean
}): React.JSX.Element {
  return (
    <div className="flex items-center gap-2.5 border-t border-subtle pt-2.5 text-ds-xs text-secondary">
      <Avatar userId={p.author_id} name={p.author_name} avatarUrl={p.author_avatar_url} size={20} />
      <span className="min-w-0 truncate">{p.author_name}</span>
      {p.comment_count > 0 && (
        <span
          className="flex shrink-0 items-center gap-1 text-muted"
          title={`${p.comment_count} ${p.comment_count === 1 ? 'comentário' : 'comentários'}`}
        >
          <ChatBubbleIcon size={16} />
          {p.comment_count}
        </span>
      )}
      <span className="ml-auto" />
      {interactive && <IssueChip proposal={p} />}
      <AssigneeAvatar proposal={p} meId={meId} />
    </div>
  )
}

function IssueChip({ proposal: p }: { proposal: Proposal }): React.JSX.Element | null {
  if (!p.github_issue_url) return null
  return (
    <a
      href={p.github_issue_url}
      target="_blank"
      rel="noreferrer"
      onClick={stopPropagation}
      aria-label={`Issue #${p.github_issue_number} no GitHub`}
      className="focus-ring shrink-0 rounded-md bg-fg/5 px-1.5 py-0.5 font-semibold text-brand hover:bg-fg/10 hover:text-strong"
    >
      #{p.github_issue_number}
    </a>
  )
}

/** Quem do time está com o card, fora da votação (contorno verde). */
function AssigneeAvatar({
  proposal: p,
  meId
}: {
  proposal: Proposal
  meId: string | null
}): React.JSX.Element | null {
  const a = p.assignee
  if (!a || p.status === 'voting') return null
  return (
    <span
      className="flex shrink-0 rounded-full outline-2 outline-offset-2 outline-success"
      title={a.id === meId ? 'Com você' : `Com ${a.name}`}
    >
      <Avatar userId={a.id} name={a.name} avatarUrl={a.avatar_url} size={20} />
    </span>
  )
}
