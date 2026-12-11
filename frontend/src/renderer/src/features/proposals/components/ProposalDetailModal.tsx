import { useState } from 'react'
import type { Proposal, ProposalStatus } from '../api/proposals'
import { canArchive } from '../lib/archive'
import { canDeleteProposal, canEditProposal, canVote, closeLabel } from '../lib/proposals'
import MediaLightbox from '../../chat/components/MediaLightbox'
import Modal from '../../../shared/ui/Modal'
import NewProposalModal from './NewProposalModal'
import { ProposalVoteButtons } from './ProposalCardParts'
import {
  DetailActions,
  DetailByline,
  DetailFacts,
  DetailImages,
  DetailVotes
} from './ProposalDetailParts'
import ProposalComments from './ProposalComments'

interface ProposalDetailModalProps {
  proposal: Proposal
  now: number
  meId: string | null
  isTech: boolean
  busy: boolean
  onVote: (approve: boolean) => void
  onRemoveVote: () => void
  onMove: (status: ProposalStatus) => void
  onDelete: () => void
  onClose: () => void
}

/**
 * Versão expandida do card: à esquerda texto, imagens e comentários; no painel
 * lateral votação, detalhes e ações.
 */
function ProposalDetailModal({
  proposal: p,
  now,
  meId,
  isTech,
  busy,
  onVote,
  onRemoveVote,
  onMove,
  onDelete,
  onClose
}: ProposalDetailModalProps): React.JSX.Element {
  const [editing, setEditing] = useState(false)
  const [zoomed, setZoomed] = useState<string | null>(null)
  const open = canVote(p, now)
  const canEdit = canEditProposal(p, meId, isTech, now)
  const canDelete = canDeleteProposal(p, meId, isTech)

  return (
    <>
      <Modal open title={p.title} onClose={onClose} xl>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_17.5rem]">
          <div className="flex min-w-0 flex-col gap-4">
            <DetailByline proposal={p} now={now} />

            {p.description && (
              <p className="whitespace-pre-wrap wrap-break-word text-ds-sm leading-relaxed text-normal">
                {p.description}
              </p>
            )}

            <DetailImages images={p.images} onZoom={setZoomed} />

            {closeLabel(p) && <p className="text-ds-xs text-muted">{closeLabel(p)}</p>}

            <section className="min-w-0 rounded-lg border border-subtle bg-fg/3 p-4 lg:max-h-[56vh] lg:overflow-y-auto">
              <ProposalComments proposalId={p.id} meId={meId} isTech={isTech} />
            </section>
          </div>

          <aside className="flex min-w-0 flex-col gap-5 self-start rounded-lg bg-tertiary p-4 max-lg:order-first">
            <DetailVotes proposal={p} />
            {open && (
              <ProposalVoteButtons
                myVote={p.my_vote}
                busy={busy}
                onVote={onVote}
                onRemoveVote={onRemoveVote}
              />
            )}
            <DetailFacts proposal={p} />
            <DetailActions
              proposal={p}
              isTech={isTech}
              canArchive={canArchive(p, isTech)}
              canEdit={canEdit}
              canDelete={canDelete}
              busy={busy}
              onMove={onMove}
              onEdit={() => setEditing(true)}
              onDelete={onDelete}
            />
          </aside>
        </div>
      </Modal>

      <NewProposalModal open={editing} proposal={p} onClose={() => setEditing(false)} />
      {zoomed && (
        <MediaLightbox src={zoomed} alt="Imagem da proposta" onClose={() => setZoomed(null)} />
      )}
    </>
  )
}

export default ProposalDetailModal
