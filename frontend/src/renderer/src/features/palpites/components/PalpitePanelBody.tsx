import { useState } from 'react'
import Button from '../../../shared/ui/Button'
import { PlusIcon } from '../../../shared/ui/icons'
import type { Palpite, PalpiteExcess, PalpiteOption, PointsView } from '../api/palpites'
import { DEFAULT_EXCESS, myOutlook } from '../lib/excedente'
import { manageActions } from '../lib/gerenciar'
import { pontosNumero } from '../../creditos/lib/pontos'
import { blockedMessage, hasStakePoints, isActive, POINTS_NOTE } from '../lib/palpites'
import { balanceOf } from '../lib/saldo'
import PalpiteCancelNotice from './PalpiteCancelNotice'
import PalpiteExcessChoice from './PalpiteExcessChoice'
import PalpiteHeader from './PalpiteHeader'
import PalpiteManageBar from './PalpiteManageBar'
import PalpiteMySummary from './PalpiteMySummary'
import PalpiteOptions from './PalpiteOptions'
import PalpiteStakeBar from './PalpiteStakeBar'

export interface PalpiteActions {
  onCreate: () => void
  onStake: (option: PalpiteOption, points: number, excess: PalpiteExcess) => void
  onExcess: (excess: PalpiteExcess) => void
  onAcceptCancel: () => void
  onRefuseCancel: () => void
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
  /** Nome de quem está na call (para "{nome} pediu para cancelar o palpite."). */
  nameOf?: (id: string) => string
}

const SOMEONE = (): string => 'Alguém'

/** Aberto, com o palpite da pessoa no lado mais pesado (e alguém do outro lado). */
function needsExcessChoice(p: Palpite): boolean {
  if (p.status !== 'open' || !p.my) return false
  const o = myOutlook(p, p.my.option, 0, p.my.excess ?? DEFAULT_EXCESS)
  return o.heavy && !o.otherEmpty
}

/**
 * O palpite: pergunta e estado, as opções, o resumo do palpite da pessoa, a
 * escolha do excesso, os valores e, separado embaixo, o que quem abriu ou
 * transmite pode fazer.
 */
function PalpiteView({
  palpite,
  points,
  myId,
  canModerate,
  now,
  busy,
  actions,
  nameOf = SOMEONE
}: Omit<PanelBodyProps, 'palpite' | 'error'> & { palpite: Palpite }): React.JSX.Element {
  const [picked, setPicked] = useState<PalpiteOption | null>(null)
  const open = palpite.status === 'open'
  const canPlay = Boolean(points?.can_play)
  const canPick = open && canPlay && Boolean(points && hasStakePoints(points))
  const option = palpite.my?.option ?? picked
  const excess = palpite.my?.excess ?? DEFAULT_EXCESS

  return (
    <div className="flex flex-col gap-3">
      <PalpiteCancelNotice
        palpite={palpite}
        myId={myId}
        nameOf={nameOf}
        busy={busy}
        onAccept={actions.onAcceptCancel}
        onRefuse={actions.onRefuseCancel}
      />
      <PalpiteHeader palpite={palpite} now={now} />
      <PalpiteOptions palpite={palpite} selected={option} canPick={canPick} onPick={setPicked} />
      <PalpiteMySummary palpite={palpite} />
      {needsExcessChoice(palpite) && (
        <PalpiteExcessChoice palpite={palpite} busy={busy} onChange={actions.onExcess} />
      )}
      {open && canPlay && points && (
        <PalpiteStakeBar
          palpite={palpite}
          option={option}
          points={points}
          excess={excess}
          busy={busy}
          onStake={(n) => option && actions.onStake(option, n, excess)}
        />
      )}
      {isActive(palpite) && (
        <PalpiteManageBar
          palpite={palpite}
          actions={manageActions(palpite, myId, canModerate)}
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
 * um, e embaixo o saldo (o dos pontos comprados) e o aviso de que pontos
 * não são dinheiro.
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
            Seus pontos: {pontosNumero(balanceOf(points))}
          </p>
          <p className="text-ds-xs text-muted">{POINTS_NOTE}</p>
        </div>
      )}
    </div>
  )
}

export default PalpitePanelBody
