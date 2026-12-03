import Button from '../../../shared/ui/Button'
import { CheckIcon, CopyIcon } from '../../../shared/ui/icons'
import type { ApoioCharge } from '../api/apoio'
import { formatBRL } from '../lib/apoio'
import { APOIO_TITLE_ID } from './ApoioAmountStep'

interface Props {
  charge: ApoioCharge
  copied: boolean
  onCopy(): void
}

/** Segundo passo: o Pix gerado. No celular, copiar é o caminho principal. */
function ApoioPixStep({ charge, copied, onCopy }: Props): React.JSX.Element {
  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <h2 id={APOIO_TITLE_ID} className="text-ds-lg font-bold text-strong">
        {formatBRL(charge.amount_cents)} via Pix
      </h2>
      <p className="text-ds-sm text-muted">Escaneie no app do banco ou copie o código. Vale por 30 minutos.</p>
      {charge.qr_base64 && (
        <img
          src={`data:image/png;base64,${charge.qr_base64}`}
          alt="QR code do Pix"
          width={200}
          height={200}
          className="size-[200px] rounded-lg bg-white p-2"
        />
      )}
      <code className="w-full truncate rounded-lg bg-fg/5 px-3 py-2 text-left text-ds-xs text-muted" title={charge.qr_code}>
        {charge.qr_code}
      </code>
      <Button variant="secondary" size="lg" className="w-full" icon={copied ? CheckIcon : CopyIcon} onClick={onCopy}>
        {copied ? 'Código copiado' : 'Copiar código'}
      </Button>
      <span className="inline-flex items-center gap-2 rounded-full bg-fg/[0.07] px-3 py-1 text-ds-xs font-semibold text-normal">
        <span aria-hidden="true" className="size-1.5 animate-pulse rounded-full bg-warning" />
        aguardando pagamento…
      </span>
      <p className="text-ds-xs text-muted">Pode fechar esta janela: quando cair, o Salinha Bot avisa você na DM.</p>
    </div>
  )
}

export default ApoioPixStep
