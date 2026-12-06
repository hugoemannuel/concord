import Spinner from '../../../shared/ui/Spinner'
import type { Coin } from '../api/creditos'
import { coinLabel, formatBRL } from '../lib/creditos'
import { pontosEPreco } from '../lib/pontos'

interface Props {
  /** null: ainda carregando. */
  coins: Coin[] | null
  amountCents: number
  busy: boolean
  error: string | null
  onChoose(code: string): void
}

/** Cripto: a moeda. Abaixo do mínimo dela, a moeda aparece desabilitada com o mínimo. */
function RecargaMoedaStep({ coins, amountCents, busy, error, onChoose }: Props): React.JSX.Element {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-ds-sm font-medium tabular-nums text-strong">{pontosEPreco(amountCents)}</p>
      {coins === null ? (
        <Spinner className="mx-auto my-6" />
      ) : (
        <ul className="flex flex-col gap-2">
          {coins.map((c) => {
            const below = amountCents < c.min_cents
            return (
              <li key={c.code}>
                <button
                  type="button"
                  disabled={below || busy}
                  onClick={() => onChoose(c.code)}
                  className="focus-ring flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 rounded-lg border border-subtle bg-fg/5 px-4 text-left transition-colors hover:bg-fg/10 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <span className="min-w-0 truncate text-ds-sm font-semibold text-strong">
                    {coinLabel(c)}
                  </span>
                  {below && (
                    <span className="shrink-0 text-ds-xs text-muted">
                      mínimo {formatBRL(c.min_cents)}
                    </span>
                  )}
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {busy && <Spinner className="mx-auto" />}
      {error && (
        <p role="alert" className="text-center text-ds-sm text-danger">
          {error}
        </p>
      )}
    </div>
  )
}

export default RecargaMoedaStep
