import { useId, useState } from 'react'
import Button from '../../../shared/ui/Button'
import { ClockIcon } from '../../../shared/ui/icons'
import { useNow } from '../../../shared/hooks/useNow'
import { fromLocalInput, toLocalInput } from '../../events/lib/eventTime'
import { ownSubmit } from '../lib/ownSubmit'
import { whenError, whenLabel, type QuickTime } from '../lib/quickTimes'

const DAY_MS = 86_400_000

/**
 * Escolher quando: os atalhos (um toque já confirma) e a data e hora livres,
 * sempre no relógio do aparelho.
 */
export default function WhenPicker({
  times,
  maxDays,
  confirmLabel,
  busy,
  onPick
}: {
  times: (now: Date) => QuickTime[]
  maxDays: number
  /** Texto do botão da data livre. */
  confirmLabel: string
  busy: boolean
  onPick: (at: Date) => void
}): React.JSX.Element {
  const now = new Date(useNow(30_000))
  const [custom, setCustom] = useState('')
  const [error, setError] = useState<string | null>(null)
  const errorId = useId()

  const submit = (e: React.FormEvent): void => {
    ownSubmit(e)
    const iso = fromLocalInput(custom)
    const problem = whenError(iso, new Date(), maxDays)
    setError(problem)
    if (iso && !problem) onPick(new Date(iso))
  }

  // "Em 20 minutos" conta do toque, não de quando a janela abriu.
  const fresh = (t: QuickTime): Date => times(new Date()).find((o) => o.id === t.id)?.at ?? t.at

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <ul className="flex flex-col gap-1">
        {times(now).map((t) => (
          <li key={t.id}>
            <button
              type="button"
              disabled={busy}
              onClick={() => onPick(fresh(t))}
              className="focus-ring flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-lg bg-fg/5 px-3 py-2 text-left text-ds-sm transition-colors hover:bg-fg/10 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <ClockIcon size={16} className="shrink-0 text-muted" />
              <span className="min-w-0 flex-1 font-medium text-strong">{t.label}</span>
              <span className="shrink-0 text-ds-xs text-muted">{whenLabel(t.at, now)}</span>
            </button>
          </li>
        ))}
      </ul>
      <form noValidate onSubmit={submit} className="flex flex-col gap-2">
        <label className="flex flex-col gap-1.5 text-ds-sm font-medium text-secondary">
          Outra data e hora
          <input
            type="datetime-local"
            name="agenda-when"
            autoComplete="off"
            className="glass-input"
            min={toLocalInput(now.toISOString())}
            max={toLocalInput(new Date(now.getTime() + maxDays * DAY_MS).toISOString())}
            value={custom}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            onChange={(e) => {
              setCustom(e.target.value)
              setError(null)
            }}
          />
        </label>
        {error && (
          <p id={errorId} role="alert" className="text-ds-sm text-danger">
            {error}
          </p>
        )}
        <Button type="submit" loading={busy} className="self-stretch sm:self-end">
          {confirmLabel}
        </Button>
      </form>
    </div>
  )
}
