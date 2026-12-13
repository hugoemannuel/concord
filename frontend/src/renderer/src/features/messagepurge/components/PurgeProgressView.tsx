import Button from '../../../shared/ui/Button'
import type { PurgeProgress } from '../api/messagePurge'
import { progressText } from '../lib/purgeScope'

/** "Apagando suas mensagens…" com a barra; fechar não cancela a limpeza. */
export default function PurgeProgressView({
  progress,
  onClose
}: {
  progress: PurgeProgress
  onClose: () => void
}): React.JSX.Element {
  const { remaining, total } = progress
  const pct = total ? Math.round(((total - remaining) / total) * 100) : 0
  return (
    <div className="flex flex-col gap-3">
      <p className="text-ds-md font-medium text-strong">Apagando suas mensagens…</p>
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        className="h-2 overflow-hidden rounded-full bg-fg/10"
      >
        <div className="h-full bg-[var(--text-strong)] transition-[width]" style={{ width: `${pct}%` }} />
      </div>
      <p className="text-ds-sm text-secondary">
        {progressText(remaining, total)}. Pode levar alguns minutos; dá para fechar esta janela.
      </p>
      <div className="flex justify-end">
        <Button type="button" variant="secondary" onClick={onClose} className="min-h-10">
          Fechar
        </Button>
      </div>
    </div>
  )
}
