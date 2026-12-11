import Button from '../../../shared/ui/Button'
import Spinner from '../../../shared/ui/Spinner'
import { CheckIcon, CopyIcon } from '../../../shared/ui/icons'
import type { Coin, PayInfo } from '../api/creditos'
import { useCopiado } from '../hooks/useCopiado'
import { payLabels } from '../lib/creditos'
import { pontosEPreco } from '../lib/pontos'

interface CryptoProps {
  pay: PayInfo
  /** Os pontos comprados (em centavos), para o resumo. */
  amountCents: number
  url: string
  coins: Coin[] | null
  onReopen(): void
}

/**
 * Cripto: o que precisa chegar (a carteira pode descontar a taxa de rede do
 * que envia, e o que chega a menos não credita sozinho), o endereço e a
 * rede para copiar; a página da NOWPayments tem o QR.
 */
function RecargaCriptoStep({
  pay,
  amountCents,
  url,
  coins,
  onReopen
}: CryptoProps): React.JSX.Element {
  const { coin, network } = payLabels(pay, coins)
  const { copied, copy } = useCopiado()
  return (
    <div className="flex flex-col gap-4">
      <p className="text-ds-md font-semibold tabular-nums text-strong">
        {pontosEPreco(amountCents)}
      </p>
      <div className="flex flex-col gap-2 text-ds-sm text-normal">
        <p>
          O valor que precisa <strong className="font-semibold text-strong">chegar</strong> é
          exatamente{' '}
          <strong className="font-semibold text-strong">
            {pay.amount} {coin}
          </strong>
          , pela rede <strong className="font-semibold text-strong">{network}</strong>.
        </p>
        <p>
          Carteiras e corretoras costumam descontar a taxa de rede do valor enviado. Se a sua faz
          isso, envie o valor mais a taxa: o que conta é o que chega no endereço.
        </p>
        <p className="text-warning">
          Se chegar menos, entram só os pontos proporcionais ao que chegou.
        </p>
      </div>
      <code className="block break-all rounded-lg bg-fg/5 px-3 py-2 text-ds-sm text-strong">
        {pay.address}
      </code>
      <CopyButtons pay={pay} copied={copied} onCopy={copy} />
      {url && (
        <Button variant="ghost" className="w-full" onClick={onReopen}>
          Abrir página com QR
        </Button>
      )}
      <div className="flex items-center gap-3">
        <Spinner className="shrink-0" />
        <p className="text-ds-xs text-muted">
          O saldo entra quando a rede confirmar. Pode levar alguns minutos.
        </p>
      </div>
    </div>
  )
}

interface CopyButtonsProps {
  pay: PayInfo
  /** O botão que mostra "Copiado" agora (null = nenhum). */
  copied: string | null
  onCopy(key: string, text: string): void
}

/** Copiar valor e endereço; o que acabou de copiar mostra "Copiado" (e é anunciado). */
export function CopyButtons({ pay, copied, onCopy }: CopyButtonsProps): React.JSX.Element {
  const items = [
    { key: 'valor', label: 'Copiar valor', text: pay.amount },
    { key: 'endereco', label: 'Copiar endereço', text: pay.address }
  ]
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {items.map(({ key, label, text }) => (
        <Button
          key={key}
          variant="secondary"
          icon={copied === key ? CheckIcon : CopyIcon}
          onClick={() => onCopy(key, text)}
        >
          {copied === key ? 'Copiado' : label}
        </Button>
      ))}
      <p role="status" aria-live="polite" className="sr-only">
        {copied ? 'Copiado' : ''}
      </p>
    </div>
  )
}

export default RecargaCriptoStep
