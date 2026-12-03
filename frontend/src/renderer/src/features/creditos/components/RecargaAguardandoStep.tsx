import Button from '../../../shared/ui/Button'
import Spinner from '../../../shared/ui/Spinner'
import { CheckIcon, CopyIcon } from '../../../shared/ui/icons'
import type { Coin, PayInfo, TopUp } from '../api/creditos'
import { useCopiado } from '../hooks/useCopiado'
import { payLabels } from '../lib/creditos'

interface Props {
  topUp: TopUp
  coins: Coin[] | null
  onReopen(): void
  onCancel(): void
}

/** Esperando o pagamento: muda sozinho para "recebido" (WS ou consulta a cada 5 s). */
function RecargaAguardandoStep({ topUp, coins, onReopen, onCancel }: Props): React.JSX.Element {
  if (topUp.pay)
    return <CryptoWaiting pay={topUp.pay} url={topUp.url} coins={coins} onReopen={onReopen} />
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start gap-3">
        <Spinner className="mt-0.5 shrink-0" />
        <p className="text-ds-sm text-normal">
          Abrimos a página de pagamento no seu navegador. Assim que o pagamento cair, seu saldo
          aparece aqui.
        </p>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row-reverse">
        <Button size="lg" className="w-full sm:w-auto" onClick={onReopen}>
          Abrir de novo
        </Button>
        <Button variant="ghost" size="lg" className="w-full sm:w-auto" onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </div>
  )
}

interface CryptoProps {
  pay: PayInfo
  url: string
  coins: Coin[] | null
  onReopen(): void
}

/** Cripto: valor exato, endereço e rede para copiar; a página da NOWPayments tem o QR. */
function CryptoWaiting({ pay, url, coins, onReopen }: CryptoProps): React.JSX.Element {
  const { coin, network } = payLabels(pay, coins)
  const { copied, copy } = useCopiado()
  return (
    <div className="flex flex-col gap-4">
      <p className="text-ds-sm text-normal">
        Envie exatamente{' '}
        <strong className="font-semibold text-strong">
          {pay.amount} {coin}
        </strong>{' '}
        para o endereço abaixo, pela rede{' '}
        <strong className="font-semibold text-strong">{network}</strong>. Rede ou valor diferente
        pode fazer o pagamento se perder.
      </p>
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

export default RecargaAguardandoStep
