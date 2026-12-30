import { useState } from 'react'
import Button from '../../../../shared/ui/Button'
import { LoadError, Loading } from '../../../admin/components/LoadNotice'
import { Markers } from '../../../admin/components/Markers'
import type { AdminMatchDetail } from '../../api/adminSalinhas'
import { useAdminMatchDetail } from '../../hooks/useAdminSalinhas'
import {
  formatMatchDate,
  matchKindLabel,
  matchServersText,
  matchSlotSummary,
  matchStatusLabel
} from '../../lib/adminSalinhas'
import { AdminMatchModerationModal, type MatchModerationMode } from './AdminMatchModals'

/** Detalhe da partida aberta no painel do time, com ações de moderação. */
export function AdminMatchDetailPanel({
  id,
  onCancelled,
  onDeleted
}: {
  id: string
  onCancelled: (id: string) => void
  onDeleted: (id: string) => void
}): React.JSX.Element {
  const { detail, status, busy, error, reload, cancel, remove } = useAdminMatchDetail(
    id,
    onCancelled,
    onDeleted
  )
  const [modalMode, setModalMode] = useState<MatchModerationMode | null>(null)

  if (status === 'loading') return <Loading />
  if (!detail) {
    return <LoadError text="Não foi possível carregar a partida." onRetry={reload} />
  }

  return (
    <>
      <AdminMatchDetailView detail={detail} busy={busy} error={error} onOpenModal={setModalMode} />
      <AdminMatchModerationModal
        mode={modalMode}
        game={detail.game}
        postCount={detail.post_count}
        pending={busy}
        onCancelMatch={cancel}
        onDeleteMatch={remove}
        onClose={() => setModalMode(null)}
      />
    </>
  )
}

export function AdminMatchDetailView({
  detail,
  busy,
  error,
  onOpenModal
}: {
  detail: AdminMatchDetail
  busy: boolean
  error: string | null
  onOpenModal: (mode: MatchModerationMode) => void
}): React.JSX.Element {
  return (
    <div className="flex flex-col gap-4">
      <MatchHeader detail={detail} />
      <MatchNote note={detail.note} />
      <MatchInfoGrid detail={detail} />
      <MatchParticipants detail={detail} />
      <MatchError error={error} />
      <MatchActionBar status={detail.status} busy={busy} onOpenModal={onOpenModal} />
    </div>
  )
}

function MatchHeader({ detail }: { detail: AdminMatchDetail }): React.JSX.Element {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="break-words text-ds-md font-semibold text-strong">{detail.game}</h2>
        <Markers items={[matchKindLabel(detail.kind), matchStatusLabel(detail.status)]} />
      </div>
      <p className="text-ds-sm text-muted">{matchServersText(detail)}</p>
    </div>
  )
}

function MatchNote({ note }: { note: string }): React.JSX.Element | null {
  if (!note) return null
  return (
    <div className="rounded-lg bg-fg/5 p-3">
      <p className="text-ds-xs font-medium uppercase text-muted">Recado</p>
      <p className="mt-1 break-words text-ds-sm text-normal">{note}</p>
    </div>
  )
}

function MatchInfoGrid({ detail }: { detail: AdminMatchDetail }): React.JSX.Element {
  const marked = detail.seats_placeholder > 0 ? ` (${detail.seats_placeholder} marcados)` : ''
  return (
    <dl className="grid grid-cols-1 gap-3 text-ds-sm sm:grid-cols-2">
      <div>
        <dt className="text-ds-xs text-muted">Publicada por</dt>
        <dd className="text-normal">
          {detail.creator.display_name} (@{detail.creator.username})
        </dd>
      </div>
      <div>
        <dt className="text-ds-xs text-muted">Canal de voz</dt>
        <dd className="text-normal">{detail.channel_name || '—'}</dd>
      </div>
      <div>
        <dt className="text-ds-xs text-muted">Horário</dt>
        <dd className="text-normal">{formatMatchDate(detail.starts_at)}</dd>
      </div>
      <div>
        <dt className="text-ds-xs text-muted">Criada em</dt>
        <dd className="text-normal">{formatMatchDate(detail.created_at)}</dd>
      </div>
      <div>
        <dt className="text-ds-xs text-muted">Lugares ocupados</dt>
        <dd className="text-normal">{matchSlotSummary(detail) + marked}</dd>
      </div>
      <div>
        <dt className="text-ds-xs text-muted">Avisos do bot nos canais</dt>
        <dd className="text-normal">{detail.post_count}</dd>
      </div>
    </dl>
  )
}

function MatchParticipants({ detail }: { detail: AdminMatchDetail }): React.JSX.Element | null {
  const seated = detail.seats.filter((s) => s.user_id)
  if (seated.length === 0) return null
  return (
    <div className="flex flex-col gap-1.5">
      <h3 className="text-ds-xs font-medium uppercase text-muted">Participantes</h3>
      <ul className="flex flex-wrap gap-1.5">
        {seated.map((s) => (
          <li
            key={`${s.side}-${s.position}`}
            className="rounded-md bg-fg/5 px-2 py-1 text-ds-xs text-normal"
          >
            {s.display_name || s.user_id}
            {detail.kind === 'duelo' ? ` (${s.side.toUpperCase()})` : ''}
          </li>
        ))}
      </ul>
    </div>
  )
}

function MatchError({ error }: { error: string | null }): React.JSX.Element | null {
  if (!error) return null
  return (
    <p role="alert" className="break-words text-ds-sm text-danger">
      {error}
    </p>
  )
}

function MatchActionBar({
  status,
  busy,
  onOpenModal
}: {
  status: AdminMatchDetail['status']
  busy: boolean
  onOpenModal: (mode: MatchModerationMode) => void
}): React.JSX.Element {
  return (
    <div className="flex flex-col gap-2 border-t border-default pt-3 sm:flex-row sm:flex-wrap">
      {status === 'open' && (
        <Button variant="danger" size="md" disabled={busy} onClick={() => onOpenModal('cancelar')}>
          Cancelar partida
        </Button>
      )}
      <Button variant="danger" size="md" disabled={busy} onClick={() => onOpenModal('apagar')}>
        Apagar partida e avisos
      </Button>
    </div>
  )
}
