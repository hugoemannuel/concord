import { useId } from 'react'
import type { Palpite, PalpiteExcess } from '../api/palpites'
import { DEFAULT_EXCESS, myOutlook } from '../lib/excedente'
import { EXCESS_TITLE, excessChoices } from '../lib/resumo'

interface Props {
  /** Aberto, 1 contra 1, com o palpite da pessoa no lado mais pesado. */
  palpite: Palpite
  busy: boolean
  onChange: (excess: PalpiteExcess) => void
}

/**
 * 1 contra 1 desbalanceado, para quem está no lado mais pesado: aceitar a
 * diferença (o padrão: sem escolha até os palpites fecharem, aceitou) ou
 * retirar o excedente, cada um com a consequência em números.
 */
function PalpiteExcessChoice({ palpite, busy, onChange }: Props): React.JSX.Element | null {
  const titleId = useId()
  const my = palpite.my
  if (!my) return null
  const value = my.excess ?? DEFAULT_EXCESS
  const choices = excessChoices(
    myOutlook(palpite, my.option, 0, 'withdraw'),
    myOutlook(palpite, my.option, 0, 'keep')
  )

  return (
    <div role="radiogroup" aria-labelledby={titleId} className="flex flex-col gap-2">
      <p id={titleId} className="text-ds-sm font-semibold text-strong">
        {EXCESS_TITLE}
      </p>
      {choices.map((c) => {
        const checked = c.value === value
        return (
          <button
            key={c.value}
            type="button"
            role="radio"
            aria-checked={checked}
            disabled={busy}
            onClick={() => !checked && onChange(c.value)}
            className={`focus-ring flex min-h-11 w-full cursor-pointer items-start gap-3 rounded-lg border px-3 py-2 text-left transition-colors disabled:cursor-default ${checked ? 'border-brand bg-brand/15' : 'border-subtle bg-fg/5 enabled:hover:bg-fg/10'}`}
          >
            <span
              aria-hidden="true"
              className={`mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border-2 ${checked ? 'border-brand' : 'border-strong'}`}
            >
              {checked && <span className="size-2 rounded-full bg-brand" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-ds-sm font-semibold text-strong">{c.title}</span>
              <span className="block break-words text-ds-xs tabular-nums text-secondary">
                {c.text}
              </span>
            </span>
          </button>
        )
      })}
    </div>
  )
}

export default PalpiteExcessChoice
