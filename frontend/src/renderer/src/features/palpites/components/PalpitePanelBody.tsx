import { useState } from 'react'
import Button from '../../../shared/ui/Button'
import { PlusIcon } from '../../../shared/ui/icons'
import type { Palpite, PalpiteOption, PointsView } from '../api/palpites'
import {
  blockedMessage,
  canCancel,
  canManage,
  formatPoints,
  hasStakePoints,
  isActive,
  POINTS_NOTE,
  statusText,
  timeLeft
} from '../lib/palpites'
import PalpiteManageBar from './PalpiteManageBar'
import PalpiteOptions from './PalpiteOptions'
import PalpiteStakeBar from './PalpiteStakeBar'

export interface PalpiteActions {
  onCreate: () => void
  onStake: (option: PalpiteOption, points: number) => void
  onLock: () => void
  onResolve: (winner: PalpiteOption) => void
  onCancel: () => void
}

export interface PanelBodyProps {
  palpite: Palpite | null
  points: PointsView | null
  myId: string | undefined
  /** Modero a call: o cancelar aparece mesmo sem ter aberto nem transmitir. */
  canModerate: boolean
  now: number
  busy: boolean
  error: string | null
  actions: PalpiteActions
}

/** Linha do resultado automático e, antes da partida, o aviso de espera. */
function AutoLine({ palpite }: { palpite: Palpite }): React.JSX.Element | null {
  if (!palpite.auto) return null
  const waiting = palpite.auto.state === 'waiting' && isActive(palpite)
  return (
    <div className="text-ds-xs text-muted">
      <p className="break-words">Resultado automático pela conta {palpite.auto.riot_id} (LoL)</p>
      {waiting && <p>Aguardando a partida começar…</p>}
    </div>
  )
}

/** O palpite: pergunta, opções, prazo, aviso do estado e o que dá para fazer. */
function PalpiteView({
  palpite,
  points,
  myId,
  canModerate,
  now,
  busy,
  actions
}: Omit<PanelBodyProps, 'palpite' | 'error'> & { palpite: Palpite }): React.JSX.Element {
  const [picked, setPicked] = useState<PalpiteOption | null>(null)
  const open = palpite.status === 'open'
  const canPlay = Boolean(points?.can_play)
  const canPick = open && canPlay && Boolean(points && hasStakePoints(points))
  const option = palpite.my?.option ?? picked
  const status = statusText(palpite)

  return (
    <div className="flex flex-col gap-3">
      <h3 className="break-words text-ds-md font-semibold text-strong">{palpite.question}</h3>
      {open && (
        <p className="text-ds-xs tabular-nums text-secondary">
          Palpites fecham em {timeLeft(palpite.closes_at, now)}
        </p>
      )}
      <PalpiteOptions palpite={palpite} selected={option} canPick={canPick} onPick={setPicked} />
      {/* Sempre montado (vazio fica só para o leitor de tela): a mudança de estado é anunciada. */}
      <p
        role="status"
        aria-live="polite"
        className={status ? 'text-ds-sm font-medium text-strong' : 'sr-only'}
      >
        {status}
      </p>
      <AutoLine palpite={palpite} />
      {open && canPlay && points && (
        <PalpiteStakeBar
          palpite={palpite}
          option={option}
          points={points}
          busy={busy}
          onStake={(n) => option && actions.onStake(option, n)}
        />
      )}
      {isActive(palpite) && (
        <PalpiteManageBar
          palpite={palpite}
          controls={canManage(palpite, myId)}
          cancel={canCancel(palpite, myId, canModerate)}
          busy={busy}
          onLock={actions.onLock}
          onResolve={actions.onResolve}
          onCancel={actions.onCancel}
        />
      )}
    </div>
  )
}

/**
 * Conteúdo do painel (sem store): o palpite da live, ou o convite para abrir
 * um, e embaixo o saldo e o aviso de que pontos não são dinheiro.
 */
function PalpitePanelBody(props: PanelBodyProps): React.JSX.Element {
  const { palpite, points, error, busy, actions } = props
  const blocked = points && !points.can_play ? blockedMessage(points.blocked) : ''
  const canCreate = Boolean(points?.can_play) && !(palpite && isActive(palpite))

  return (
    <div className="flex flex-col gap-4">
      {palpite ? (
        <PalpiteView {...props} palpite={palpite} key={palpite.id} />
      ) : (
        <p className="text-ds-sm text-muted">Nenhum palpite nessa live ainda.</p>
      )}
      {error && (
        <p role="alert" className="text-ds-sm text-danger">
          {error}
        </p>
      )}
      {blocked && <p className="text-ds-sm text-muted">{blocked}</p>}
      {canCreate && (
        <Button icon={PlusIcon} disabled={busy} onClick={actions.onCreate}>
          Abrir palpite
        </Button>
      )}
      {points && (
        <div className="flex flex-col gap-1 border-t border-subtle pt-3">
          <p className="text-ds-sm font-medium tabular-nums text-strong">
            Seus pontos: {formatPoints(points.points)}
          </p>
          <p className="text-ds-xs text-muted">{POINTS_NOTE}</p>
        </div>
      )}
    </div>
  )
}

export default PalpitePanelBody
