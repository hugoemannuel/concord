import type { ComunicadoEnvio } from '../../api/envios/comunicados'
import { audienceLabel, authorLabel, resultLabel } from '../../lib/envios/comunicado'

const when = (iso: string): string =>
  new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })

function tone(e: ComunicadoEnvio): string {
  if (!e.finished_at) return 'bg-fg/10 text-muted'
  return e.failed.length > 0 ? 'bg-warning/15 text-warning' : 'bg-success/15 text-success'
}

function Row({ envio, sendingId }: { envio: ComunicadoEnvio; sendingId: string | null }): React.JSX.Element {
  const firstLine = envio.text.split('\n', 1)[0]
  return (
    <li className="flex flex-col gap-2 rounded-lg border border-subtle bg-surface px-3.5 py-3">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-ds-xs text-muted">
        <span className="font-semibold text-strong">{authorLabel(envio)}</span>
        <span>{when(envio.started_at)}</span>
        <span>{audienceLabel(envio)}</span>
        <span className={`rounded-full px-2 py-0.5 font-semibold ${tone(envio)}`}>{resultLabel(envio, sendingId)}</span>
      </p>
      <details className="min-w-0 text-ds-sm text-normal">
        <summary className="cursor-pointer truncate rounded">{firstLine}</summary>
        <p className="mt-2 whitespace-pre-wrap break-words">{envio.text}</p>
      </details>
    </li>
  )
}

/** Os últimos comunicados (pelo painel e pela VPS); null enquanto carrega. */
function ComunicadoHistory({ list, sendingId }: { list: ComunicadoEnvio[] | null; sendingId: string | null }): React.JSX.Element {
  if (list === null) return <p className="text-ds-sm text-muted">Carregando…</p>
  if (list.length === 0) return <p className="text-ds-sm text-muted">Nenhum comunicado enviado ainda.</p>
  return (
    <ul className="flex flex-col gap-2">
      {list.map((e) => (
        <Row key={e.id} envio={e} sendingId={sendingId} />
      ))}
    </ul>
  )
}

export default ComunicadoHistory
