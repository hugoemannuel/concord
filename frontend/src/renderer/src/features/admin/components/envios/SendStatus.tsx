import Button from '../../../../shared/ui/Button'
import { RefreshIcon } from '../../../../shared/ui/icons'
import type { ComunicadoProgress } from '../../api/envios/comunicados'
import type { LastSend } from '../../hooks/envios/useComunicadoSend'
import { progressPercent } from '../../lib/envios/comunicado'

interface SendStatusProps {
  progress: ComunicadoProgress | null
  busy: boolean
  last: LastSend | null
  onRetry(last: LastSend): void
}

function Progress({ progress }: { progress: ComunicadoProgress }): React.JSX.Element {
  const done = progress.sent + progress.failed
  const percent = progressPercent(progress)
  const what = progress.test ? 'Enviando o teste' : 'Enviando'
  return (
    <div className="flex flex-col gap-2">
      <p className="text-ds-sm font-medium text-strong">
        {what}: {done} de {progress.recipients}
      </p>
      <div
        role="progressbar"
        aria-label="Andamento do envio"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="h-2 w-full overflow-hidden rounded-full bg-fg/10"
      >
        <div className="h-full rounded-full bg-brand transition-[width]" style={{ width: `${percent}%` }} />
      </div>
      {progress.failed > 0 && <p className="text-ds-xs text-warning">{progress.failed} sem receber até agora</p>}
    </div>
  )
}

function Result({ last, onRetry }: { last: LastSend; onRetry(last: LastSend): void }): React.JSX.Element {
  const { sent, failed } = last.result
  return (
    <div className="flex flex-col gap-3">
      <p className="text-ds-sm font-medium text-strong">
        Pronto: {sent === 1 ? '1 conta recebeu' : `${sent} contas receberam`}.
      </p>
      {failed.length > 0 && (
        <>
          <p className="text-ds-sm text-warning">
            {failed.length === 1 ? '1 conta ficou sem receber.' : `${failed.length} contas ficaram sem receber.`}
          </p>
          <Button type="button" variant="secondary" icon={RefreshIcon} className="self-start" onClick={() => onRetry(last)}>
            Mandar de novo só para quem faltou ({failed.length})
          </Button>
        </>
      )}
    </div>
  )
}

function Body({ progress, busy, last, onRetry }: SendStatusProps): React.JSX.Element {
  if (progress) return <Progress progress={progress} />
  if (busy) return <p className="text-ds-sm text-strong">Enviando…</p>
  if (last) return <Result last={last} onRetry={onRetry} />
  return <p className="text-ds-sm text-muted">O andamento e o resultado do envio aparecem aqui.</p>
}

/** O que o leitor de tela anuncia: só o começo e o fim (o andamento muda a cada segundo). */
function announcement({ progress, busy, last }: SendStatusProps): string {
  if (progress || busy) return 'Enviando…'
  return last ? 'Envio terminado.' : ''
}

/** O andamento do envio em curso ou o resultado do último. */
function SendStatus(props: SendStatusProps): React.JSX.Element {
  return (
    <div>
      <p className="sr-only" aria-live="polite">
        {announcement(props)}
      </p>
      <Body {...props} />
    </div>
  )
}

export default SendStatus
