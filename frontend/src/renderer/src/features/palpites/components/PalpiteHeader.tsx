import type { ComponentType } from 'react'
import { ClockIcon, LockIcon, TrophyIcon, XIcon, type IconProps } from '../../../shared/ui/icons'
import type { Palpite } from '../api/palpites'
import { DEFAULT_EXCESS, myOutlook } from '../lib/excedente'
import {
  autoGameLabel,
  HISTORY_RULES,
  isActive,
  isAutoMode,
  isHistoryMode,
  timeLeft
} from '../lib/palpites'
import { announcement } from '../lib/resumo'

const STATUS_ICON: Partial<Record<Palpite['status'], ComponentType<IconProps>>> = {
  locked: LockIcon,
  resolved: TrophyIcon,
  cancelled: XIcon
}

/**
 * Linha do resultado automático e, ativo, a espera: ao vivo, até a partida
 * começar; por histórico, até ela acabar, com as regras do modo.
 */
function AutoLine({ palpite }: { palpite: Palpite }): React.JSX.Element | null {
  if (!palpite.auto || !isAutoMode(palpite.mode)) return null
  const waiting = palpite.auto.state === 'waiting' && isActive(palpite)
  const history = isHistoryMode(palpite.mode)
  return (
    <div className="flex flex-col gap-1 text-ds-xs text-muted">
      <p className="break-words">
        Resultado automático pela conta {palpite.auto.riot_id} ({autoGameLabel(palpite.mode)})
      </p>
      {waiting && (
        <p>{history ? 'Aguardando o fim da partida…' : 'Aguardando a partida começar…'}</p>
      )}
      {waiting && history && <p>{HISTORY_RULES}</p>}
    </div>
  )
}

/**
 * A pergunta e o estado: aberto, a contagem; travado, "aguardando o
 * resultado" (e o que voltou para a pessoa); resolvido ou cancelado, o
 * resultado. O aviso fica sempre montado (vazio, só para o leitor de tela):
 * a mudança de estado é anunciada.
 */
function PalpiteHeader({ palpite, now }: { palpite: Palpite; now: number }): React.JSX.Element {
  const my = palpite.my
  const outlook = my ? myOutlook(palpite, my.option, 0, my.excess ?? DEFAULT_EXCESS) : null
  const status = announcement(palpite, outlook)
  const Icon = STATUS_ICON[palpite.status]
  const tone = palpite.status === 'resolved' ? 'bg-success/10' : 'bg-fg/5'

  return (
    <div className="flex flex-col gap-2">
      <h3 className="break-words text-ds-md font-semibold text-strong">{palpite.question}</h3>
      {palpite.status === 'open' && (
        <p className="flex items-center gap-1.5 text-ds-xs tabular-nums text-secondary">
          <ClockIcon size={16} className="shrink-0" />
          Palpites fecham em {timeLeft(palpite.closes_at, now)}
        </p>
      )}
      <p
        role="status"
        aria-live="polite"
        className={
          status
            ? `flex items-start gap-2 rounded-lg px-3 py-2 text-ds-sm font-medium text-strong ${tone}`
            : 'sr-only'
        }
      >
        {status && Icon && <Icon size={16} className="mt-0.5 shrink-0 text-secondary" />}
        {status && <span className="min-w-0 break-words">{status}</span>}
      </p>
      <AutoLine palpite={palpite} />
    </div>
  )
}

export default PalpiteHeader
