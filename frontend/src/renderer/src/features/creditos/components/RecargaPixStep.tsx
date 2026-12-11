import Button from '../../../shared/ui/Button'
import Spinner from '../../../shared/ui/Spinner'
import { CheckIcon, CopyIcon } from '../../../shared/ui/icons'
import type { TopUp } from '../api/creditos'
import { useAgora } from '../hooks/useAgora'
import { useCopiado } from '../hooks/useCopiado'
import { pontosEPreco } from '../lib/pontos'
import { countdown } from '../lib/metodos'

interface PixWaitingProps {
  topUp: TopUp
  /** A hora atual (a contagem até o prazo). */
  now: number
  /** O botão que mostra "Copiado" agora (null = nenhum). */
  copied: string | null
  onCopy(key: string, text: string): void
  onReopen(): void
}

/**
 * Pix dentro do app: o QR (imagem que veio do nosso servidor, nunca de host
 * de fora), o "copia e cola", os pontos e o preço, a contagem até o prazo e a página do
 * Stripe. Muda sozinho para "recebido" (WS ou consulta a cada 5 s).
 */
export function PixWaiting({
  topUp,
  now,
  copied,
  onCopy,
  onReopen
}: PixWaitingProps): React.JSX.Element {
  const code = topUp.pix?.code ?? ''
  const qr = topUp.pix?.qr ?? ''
  return (
    <div className="flex flex-col gap-4">
      <p className="text-ds-sm text-normal">
        Escaneie o QR code no app do seu banco ou copie o código Pix.
      </p>
      {qr && (
        <img
          src={qr}
          alt="QR code do Pix"
          className="aspect-square w-full max-w-60 self-center rounded-lg"
        />
      )}
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span className="text-ds-lg font-bold tabular-nums text-strong">
          {pontosEPreco(topUp.amount_cents)}
        </span>
        <span className="text-ds-sm tabular-nums text-muted">
          Expira em {countdown(Date.parse(topUp.expires_at) - now)}
        </span>
      </div>
      <code className="block break-all rounded-lg bg-fg/5 px-3 py-2 text-ds-xs text-strong">
        {code}
      </code>
      <Button
        variant="secondary"
        icon={copied === 'codigo' ? CheckIcon : CopyIcon}
        onClick={() => onCopy('codigo', code)}
      >
        {copied === 'codigo' ? 'Copiado' : 'Copiar código'}
      </Button>
      <p role="status" aria-live="polite" className="sr-only">
        {copied ? 'Copiado' : ''}
      </p>
      {topUp.url && (
        <Button variant="ghost" onClick={onReopen}>
          Abrir no site do Stripe
        </Button>
      )}
      <div className="flex items-center gap-3">
        <Spinner className="shrink-0" />
        <p className="text-ds-xs text-muted">Assim que o pagamento cair, seu saldo aparece aqui.</p>
      </div>
    </div>
  )
}

/** A espera do Pix ligada ao relógio e ao copiar. */
function RecargaPixStep({
  topUp,
  onReopen
}: {
  topUp: TopUp
  onReopen(): void
}): React.JSX.Element {
  const now = useAgora()
  const { copied, copy } = useCopiado()
  return <PixWaiting topUp={topUp} now={now} copied={copied} onCopy={copy} onReopen={onReopen} />
}

export default RecargaPixStep
