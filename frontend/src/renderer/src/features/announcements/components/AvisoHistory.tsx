import Button from '../../../shared/ui/Button'
import type { Aviso } from '../api/avisos'
import { avisoStatus, avisoTargetSummary, type AvisoStatus } from '../lib/avisos'

const STATUS: Record<AvisoStatus, { label: string; tone: string }> = {
  live: { label: 'No ar', tone: 'bg-success/15 text-success' },
  expired: { label: 'Vencido', tone: 'bg-fg/10 text-muted' },
  ended: { label: 'Encerrado', tone: 'bg-fg/10 text-muted' }
}

const when = (iso: string): string =>
  new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

function Row({ aviso, now, onEnd }: { aviso: Aviso; now: Date; onEnd(a: Aviso): void }): React.JSX.Element {
  const status = avisoStatus(aviso, now)
  const target = avisoTargetSummary(aviso)
  return (
    <li className="flex flex-wrap items-center gap-3 rounded-lg border border-subtle bg-surface px-3.5 py-3">
      <div className="min-w-0 flex-1">
        <p className="truncate text-ds-sm font-semibold text-strong">{aviso.title}</p>
        <p className="mt-1 flex flex-wrap items-center gap-2 text-ds-xs text-muted">
          <span className={`rounded-full px-2 py-0.5 font-semibold ${STATUS[status].tone}`}>{STATUS[status].label}</span>
          <span className="rounded-full bg-brand/15 px-2 py-0.5 font-medium text-brand">{target}</span>
          <span>Enviado em {when(aviso.created_at)}</span>
          {status === 'live' && <span>Sai em {when(aviso.expires_at)}</span>}
        </p>
      </div>
      {status === 'live' && (
        <Button type="button" variant="ghost" aria-label={`Encerrar o aviso ${aviso.title}`} onClick={() => onEnd(aviso)}>
          Encerrar
        </Button>
      )}
    </li>
  )
}

/** Os avisos já enviados; null enquanto carrega. */
function AvisoHistory({
  list,
  now,
  onEnd
}: {
  list: Aviso[] | null
  now: Date
  onEnd(a: Aviso): void
}): React.JSX.Element {
  if (!list) return <p className="text-ds-sm text-muted">Carregando…</p>
  if (list.length === 0) return <p className="text-ds-sm text-muted">Nenhum aviso enviado ainda.</p>
  return (
    <ul className="flex flex-col gap-2">
      {list.map((a) => (
        <Row key={a.id} aviso={a} now={now} onEnd={onEnd} />
      ))}
    </ul>
  )
}

export default AvisoHistory
