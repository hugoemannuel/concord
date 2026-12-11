import Button from '../../../shared/ui/Button'
import type { CreditsEntry } from '../api/creditos'
import { entryDate, entryLabel } from '../lib/creditos'
import { signedPontos } from '../lib/pontos'

interface Props {
  entries: CreditsEntry[]
  /** Não há mais páginas. */
  done: boolean
  onMore(): void
}

/** Extrato: descrição com a data embaixo e o valor à direita, numa coluna só. */
function ExtratoList({ entries, done, onMore }: Props): React.JSX.Element {
  if (entries.length === 0) return <p className="text-ds-sm text-muted">Nada por aqui ainda.</p>
  return (
    <div className="flex flex-col gap-3">
      <ul className="divide-y divide-subtle rounded-lg bg-fg/5">
        {entries.map((e) => (
          <li key={e.id} className="flex items-center justify-between gap-3 px-4 py-3">
            <span className="min-w-0">
              <span className="block truncate text-ds-sm font-medium text-strong">
                {entryLabel(e)}
              </span>
              {e.message && (
                <span className="block break-words text-ds-xs text-normal">{e.message}</span>
              )}
              <span className="block text-ds-xs text-muted">{entryDate(e.created_at)}</span>
            </span>
            <span
              className={`shrink-0 text-ds-sm font-semibold tabular-nums ${e.amount_cents < 0 ? 'text-danger' : 'text-success'}`}
            >
              {signedPontos(e.amount_cents)}
            </span>
          </li>
        ))}
      </ul>
      {!done && (
        <Button variant="ghost" size="sm" className="self-start" onClick={onMore}>
          Carregar mais
        </Button>
      )}
    </div>
  )
}

export default ExtratoList
