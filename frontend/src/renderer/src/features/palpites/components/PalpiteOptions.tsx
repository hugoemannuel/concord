import { CheckIcon } from '../../../shared/ui/icons'
import type { Palpite, PalpiteOption } from '../api/palpites'
import { shares, shownTotals } from '../lib/excedente'
import { optionLabel, totalsText } from '../lib/palpites'
import { MY_SIDE, projectedNote } from '../lib/resumo'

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
 * As duas opções, empilhadas: o nome, a parte do bolo (aberto, o de uma trava
 * agora) numa barra, o total, quantas pessoas e o lado da pessoa. Quem já
 * palpitou só pode aumentar no mesmo lado: o outro fica desabilitado.
 */
function PalpiteOptions({ palpite, selected, canPick, onPick }: Props): React.JSX.Element {
  const mine = palpite.my?.option
  const shown = shownTotals(palpite)
  const share = shares(shown)
  return (
    <div className="flex flex-col gap-2" role="group" aria-label="Opções">
      {OPTIONS.map((o) => {
        const winner = palpite.winner === o
        const total = o === 'a' ? palpite.total_a : palpite.total_b
        const count = o === 'a' ? palpite.count_a : palpite.count_b
        const note = palpite.status === 'open' ? projectedNote(total, shown[o]) : null
        return (
          <button
            key={o}
            type="button"
            aria-pressed={selected === o}
            disabled={!canPick || (mine !== undefined && mine !== o)}
            onClick={() => onPick(o)}
            className={`focus-ring flex min-h-11 w-full cursor-pointer flex-col gap-1.5 rounded-lg border px-3 py-2 text-left transition-colors disabled:cursor-default ${cardClass(selected === o, winner)}`}
          >
            <span className="flex w-full items-center gap-2">
              {winner && <CheckIcon size={16} className="shrink-0 text-success" />}
              <span className="min-w-0 flex-1 break-words text-ds-sm font-semibold text-strong">
                {optionLabel(palpite, o)}
              </span>
              {mine === o && (
                <span className="shrink-0 rounded-full bg-brand/20 px-2 py-0.5 text-ds-xxs font-semibold text-brand">
                  {MY_SIDE}
                </span>
              )}
              <span className="shrink-0 text-ds-xs font-semibold tabular-nums text-secondary">
                {share[o]}%
              </span>
            </span>
            <span
              aria-hidden="true"
              className="block h-1.5 w-full overflow-hidden rounded-full bg-fg/10"
            >
              <span
                className={`block h-full rounded-full ${winner ? 'bg-success' : 'bg-brand'}`}
                style={{ width: `${share[o]}%` }}
              />
            </span>
            <span className="flex w-full flex-wrap justify-between gap-x-2 text-ds-xs tabular-nums text-muted">
              <span>{totalsText(total, count)}</span>
              {note && <span>{note}</span>}
            </span>
          </button>
        )
      })}
    </div>
  )
}

export default PalpiteOptions
