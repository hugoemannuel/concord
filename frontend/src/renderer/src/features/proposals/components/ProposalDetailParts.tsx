// Partes do modal de detalhe da proposta (ProposalDetailModal).
import type { Proposal, ProposalImage, ProposalStatus } from '../api/proposals'
import { COLUMN_TONE } from '../lib/columnTone'
import {
  BOARD_COLUMNS,
  proposalImageSrc,
  REJECTED_COLUMN,
  timeLeftLabel,
  yesPercent
} from '../lib/proposals'
import Avatar from '../../../shared/ui/Avatar'
import Button from '../../../shared/ui/Button'
import ArchiveButton from './ArchiveButton'
import MoveSelect from './MoveSelect'

const columnTitle = (status: ProposalStatus): string =>
  [...BOARD_COLUMNS, REJECTED_COLUMN].find((c) => c.status === status)?.title ?? status

/** Título de seção do painel lateral. */
function SideLabel({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <h3 className="text-ds-xxs font-semibold uppercase tracking-wide text-faint">{children}</h3>
  )
}

/** Coluna atual, autor, tempo que falta e se foi editada. */
export function DetailByline({
  proposal: p,
  now
}: {
  proposal: Proposal
  now: number
}): React.JSX.Element {
  return (
    <div className="flex flex-wrap items-center gap-2 text-ds-xs text-muted">
      <span className="inline-flex items-center gap-1.5 rounded-full bg-fg/5 px-2.5 py-0.5 font-semibold text-secondary">
        <span
          aria-hidden="true"
          className={`size-2 rounded-full bg-current ${COLUMN_TONE[p.status]}`}
        />
        {columnTitle(p.status)}
      </span>
      <Avatar userId={p.author_id} name={p.author_name} avatarUrl={p.author_avatar_url} size={20} />
      <span className="font-medium text-normal">{p.author_name}</span>
      {p.status === 'voting' && (
        <span className="text-warning">{timeLeftLabel(p.voting_ends_at, now)} restantes</span>
      )}
      {p.edited_at && <span className="text-faint">(editada)</span>}
    </div>
  )
}

/** Imagens da proposta (a primeira grande); clicar amplia. */
export function DetailImages({
  images,
  onZoom
}: {
  images: ProposalImage[]
  onZoom: (src: string) => void
}): React.JSX.Element | null {
  if (images.length === 0) return null
  return (
    <ul className="grid grid-cols-3 gap-2">
      {images.map((img, i) => (
        <li key={img.id} className={i === 0 ? 'col-span-3' : undefined}>
          <button
            type="button"
            onClick={() => onZoom(proposalImageSrc(img.url))}
            aria-label={`Ampliar imagem ${i + 1}`}
            className={`focus-ring block w-full cursor-zoom-in overflow-hidden rounded-lg border border-subtle bg-input transition-colors hover:border-normal ${
              i === 0 ? 'aspect-video' : 'aspect-square'
            }`}
          >
            <img
              src={proposalImageSrc(img.url)}
              alt={`Imagem ${i + 1} da proposta`}
              loading="lazy"
              draggable={false}
              className={`h-full w-full ${i === 0 ? 'object-contain' : 'object-cover'}`}
            />
          </button>
        </li>
      ))}
    </ul>
  )
}

/** Barra de sim × não com a porcentagem; só aparece em votação ou com votos. */
export function DetailVotes({ proposal: p }: { proposal: Proposal }): React.JSX.Element | null {
  const total = p.yes_votes + p.no_votes
  if (p.status !== 'voting' && total === 0) return null
  const percent = yesPercent(p)
  return (
    <div className="flex flex-col gap-2">
      <SideLabel>Votação</SideLabel>
      <div
        className="flex h-1.5 overflow-hidden rounded-full bg-fg/10"
        role="img"
        aria-label={`${p.yes_votes} sim e ${p.no_votes} não`}
      >
        <div className="bg-success transition-all" style={{ width: `${percent}%` }} />
        <div
          className="bg-danger transition-all"
          style={{ width: total === 0 ? '0%' : `${100 - percent}%` }}
        />
      </div>
      <p className="text-ds-xs text-secondary">
        <span className="font-semibold text-success">{p.yes_votes}</span> sim ·{' '}
        <span className="font-semibold text-danger">{p.no_votes}</span> não
        {total > 0 && ` · ${percent}% a favor`}
      </p>
    </div>
  )
}

/** Autor, quando abriu e, fora da votação, quem está fazendo. */
export function DetailFacts({ proposal: p }: { proposal: Proposal }): React.JSX.Element {
  const row = 'flex items-center justify-between gap-3'
  return (
    <div className="flex flex-col gap-2.5 text-ds-xs">
      <SideLabel>Detalhes</SideLabel>
      <div className={row}>
        <span className="text-muted">Autor</span>
        <span className="truncate text-normal">{p.author_name}</span>
      </div>
      <div className={row}>
        <span className="text-muted">Aberta em</span>
        <span className="text-normal">{new Date(p.created_at).toLocaleDateString('pt-BR')}</span>
      </div>
      {p.status !== 'voting' && (
        <div className={row}>
          <span className="text-muted">Fazendo</span>
          {p.assignee ? (
            <span className="flex min-w-0 items-center gap-1.5 text-normal">
              <Avatar
                userId={p.assignee.id}
                name={p.assignee.name}
                avatarUrl={p.assignee.avatar_url}
                size={20}
              />
              <span className="truncate">{p.assignee.name}</span>
            </span>
          ) : (
            <span className="text-faint">Ninguém ainda</span>
          )}
        </div>
      )}
    </div>
  )
}

/** Ações do painel: quero desenvolver, issue, mover (time tech), arquivar, editar e excluir. */
export function DetailActions({
  proposal: p,
  isTech,
  canArchive,
  canEdit,
  canDelete,
  busy,
  onMove,
  onEdit,
  onDelete
}: {
  proposal: Proposal
  isTech: boolean
  canArchive: boolean
  canEdit: boolean
  canDelete: boolean
  busy: boolean
  onMove: (status: ProposalStatus) => void
  onEdit: () => void
  onDelete: () => void
}): React.JSX.Element | null {
  if (!p.github_issue_url && !canEdit && !canDelete && !isTech) return null
  return (
    <div className="flex flex-col gap-2">
      <SideLabel>Ações</SideLabel>
      {isTech && p.status === 'proposed' && (
        <Button variant="contrast" disabled={busy} onClick={() => onMove('in_progress')}>
          Quero desenvolver
        </Button>
      )}
      {p.github_issue_url && (
        <a
          href={p.github_issue_url}
          target="_blank"
          rel="noreferrer"
          className="focus-ring rounded text-ds-xs font-semibold text-brand hover:text-strong hover:underline"
        >
          Issue #{p.github_issue_number} no GitHub
        </a>
      )}
      {isTech && <MoveSelect status={p.status} disabled={busy} onMove={onMove} />}
      {canArchive && <ArchiveButton id={p.id} />}
      {canEdit && (
        <Button variant="secondary" size="sm" disabled={busy} onClick={onEdit}>
          Editar
        </Button>
      )}
      {canDelete && (
        <Button
          variant="ghost"
          size="sm"
          className="text-danger"
          disabled={busy}
          onClick={onDelete}
        >
          Excluir
        </Button>
      )}
    </div>
  )
}
