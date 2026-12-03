import { CheckIcon } from '../../../shared/ui/icons'
import type { Palpite, PalpiteOption } from '../api/palpites'
import { formatPoints, optionLabel, totalsText } from '../lib/palpites'

const OPTIONS: PalpiteOption[] = ['a', 'b']

interface Props {
  palpite: Palpite
  selected: PalpiteOption | null
  /** Pode escolher agora (aberto, conta que pode palpitar). */
  canPick: boolean
  onPick: (option: PalpiteOption) => void
}

const cardClass = (selected: boolean, winner: boolean): string => {
  if (winner) return 'border-success bg-success/10'
  if (selected) return 'border-brand bg-brand/15'
  return 'border-subtle bg-fg/5 enabled:hover:bg-fg/10'
}

/**
 * As duas opções, empilhadas, com os totais e quantas pessoas. Quem já
 * palpitou só pode aumentar no mesmo lado: o outro fica desabilitado.
 */
function PalpiteOptions({ palpite, selected, canPick, onPick }: Props): React.JSX.Element {
  const mine = palpite.my?.option
  return (
    <div className="flex flex-col gap-2" role="group" aria-label="Opções">
      {OPTIONS.map((o) => {
        const winner = palpite.winner === o
        const total = o === 'a' ? palpite.total_a : palpite.total_b
        const count = o === 'a' ? palpite.count_a : palpite.count_b
        return (
          <button
            key={o}
            type="button"
            aria-pressed={selected === o}
            disabled={!canPick || (mine !== undefined && mine !== o)}
            onClick={() => onPick(o)}
            className={`focus-ring flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 text-left transition-colors disabled:cursor-default ${cardClass(selected === o, winner)}`}
          >
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5 break-words text-ds-sm font-semibold text-strong">
                {winner && <CheckIcon size={16} className="shrink-0 text-success" />}
                {optionLabel(palpite, o)}
              </span>
              <span className="block text-ds-xs tabular-nums text-muted">
                {totalsText(total, count)}
              </span>
            </span>
            {mine === o && palpite.my && (
              <span className="shrink-0 text-ds-xs font-medium tabular-nums text-secondary">
                Você pôs {formatPoints(palpite.my.points)}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

export default PalpiteOptions
