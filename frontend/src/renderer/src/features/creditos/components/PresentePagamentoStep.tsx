import Button from '../../../shared/ui/Button'
import type { CreditsView } from '../api/creditos'
import type { PickedFriend } from '../lib/presente'
import {
  buyLabel,
  OWN_LABEL,
  PAY_TITLE,
  payOptions,
  sendableText,
  type PayOption
} from '../lib/transferir'

interface Props {
  view: CreditsView
  friend: PickedFriend
  amountCents: number
  onOwn(): void
  onBuy(): void
  onBack(): void
}

interface OptionProps {
  label: string
  /** Linhas de baixo que sempre aparecem (ex.: quanto dá para enviar). */
  hints?: string[]
  option: PayOption
  onClick(): void
}

/**
 * Uma forma de enviar: cartão clicável (área de toque de 56 px, largura
 * toda); desabilitada, mostra o porquê se ele já não está nas dicas.
 */
function PayCard({ label, hints = [], option, onClick }: OptionProps): React.JSX.Element {
  const reason = option.reason && !hints.includes(option.reason) ? option.reason : null
  return (
    <button
      type="button"
      disabled={!option.enabled}
      onClick={onClick}
      className="focus-ring flex min-h-14 w-full cursor-pointer flex-col items-start justify-center gap-0.5 rounded-lg border border-subtle bg-fg/5 px-4 py-3 text-left transition-colors hover:bg-fg/10 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-fg/5"
    >
      <span className="break-words text-ds-md font-semibold text-strong">{label}</span>
      {hints.map((h) => (
        <span key={h} className="text-ds-xs text-muted">
          {h}
        </span>
      ))}
      {reason && <span className="text-ds-xs text-muted">{reason}</span>}
    </button>
  )
}

/** "Como você quer enviar?": do meu saldo ou comprando para o amigo. */
function PresentePagamentoStep({
  view,
  friend,
  amountCents,
  onOwn,
  onBuy,
  onBack
}: Props): React.JSX.Element {
  const { own, buy } = payOptions(view, amountCents)
  return (
    <div className="flex flex-col gap-3">
      <p className="text-ds-md font-semibold text-strong">{PAY_TITLE}</p>
      <PayCard label={OWN_LABEL} hints={[sendableText(view)]} option={own} onClick={onOwn} />
      <PayCard label={buyLabel(friend.name)} option={buy} onClick={onBuy} />
      <Button variant="ghost" size="sm" className="self-start" onClick={onBack}>
        Voltar
      </Button>
    </div>
  )
}

export default PresentePagamentoStep
