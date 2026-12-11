import type { Proposal, ProposalStatus } from '../api/proposals'
import { canArchive } from '../lib/archive'
import { canDeleteProposal, canVote } from '../lib/proposals'
import CardActionsMenu from './CardActionsMenu'
import {
  cardInteraction,
  ProposalCover,
  ProposalFooter,
  ProposalVoteBar,
  ProposalVoteButtons
} from './ProposalCardParts'

interface ProposalCardProps {
  proposal: Proposal
  now: number
  meId: string | null
  isTech: boolean
  busy: boolean
  /** Abre a versão expandida (modal) do card. */
  onOpen: () => void
  onVote: (approve: boolean) => void
  onRemoveVote: () => void
  onMove: (status: ProposalStatus) => void
  onDelete: () => void
  /** Clone que segue o mouse no arrasto: sem botões e sem abrir o modal. */
  overlay?: boolean
}

function ProposalCard({
  proposal: p,
  now,
  meId,
  isTech,
  busy,
  onOpen,
  onVote,
  onRemoveVote,
  onMove,
  onDelete,
  overlay = false
}: ProposalCardProps): React.JSX.Element {
  const open = canVote(p, now) && !overlay

  return (
    <article
      {...cardInteraction(overlay, p.title, onOpen)}
      className={`flex flex-col gap-2.5 rounded-lg border p-3 focus-visible:outline-2 focus-visible:outline-brand ${
        overlay
          ? 'rotate-2 cursor-grabbing border-normal bg-floating shadow-2xl shadow-black/60'
          : 'cursor-pointer border-subtle bg-surface transition-colors hover:border-normal hover:bg-accent/60'
      }`}
    >
      <ProposalCover images={p.images} />
      <div className="flex items-start gap-2">
        <h3 className="min-w-0 flex-1 wrap-break-word text-ds-sm font-semibold leading-snug text-strong">
          {p.title}
        </h3>
        {!overlay && (
          <CardActionsMenu
            proposalId={p.id}
            status={p.status}
            isTech={isTech}
            canArchive={canArchive(p, isTech)}
            canDelete={canDeleteProposal(p, meId, isTech)}
            busy={busy}
            onMove={onMove}
            onDelete={onDelete}
          />
        )}
      </div>
      {p.description && (
        <p className="-mt-1 line-clamp-2 whitespace-pre-wrap wrap-break-word text-ds-xs text-muted">
          {p.description}
        </p>
      )}

      <ProposalVoteBar proposal={p} now={now} />

      {open && (
        <ProposalVoteButtons
          myVote={p.my_vote}
          busy={busy}
          onVote={onVote}
          onRemoveVote={onRemoveVote}
        />
      )}

      <ProposalFooter proposal={p} meId={meId} interactive={!overlay} />
    </article>
  )
}

export default ProposalCard
