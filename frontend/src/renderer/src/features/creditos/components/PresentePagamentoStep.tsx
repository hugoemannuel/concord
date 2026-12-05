import Button from '../../../shared/ui/Button'
import type { CreditsView } from '../api/creditos'
import {
  balanceText,
  buyLabel,
  PAY_TITLE,
  payOptions,
  type PayOption,
  type PickedFriend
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
  /** Linha de baixo quando a opção vale (ex.: o saldo). */
  hint?: string
  option: PayOption
  onClick(): void
}

/** Uma forma de pagar: cartão clicável; desabilitada, mostra o porquê. */
function PayCard({ label, hint, option, onClick }: OptionProps): React.JSX.Element {
  return (
    <button
      type="button"
      disabled={!option.enabled}
      onClick={onClick}
      className="focus-ring flex min-h-14 w-full cursor-pointer flex-col items-start justify-center gap-0.5 rounded-lg border border-subtle bg-fg/5 px-4 py-3 text-left transition-colors hover:bg-fg/10 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-fg/5"
    >
      <span className="break-words text-ds-md font-semibold text-strong">{label}</span>
      {hint && <span className="text-ds-xs text-muted">{hint}</span>}
      {option.reason && <span className="text-ds-xs text-muted">{option.reason}</span>}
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
      <PayCard
        label="Usar meus créditos"
        hint={balanceText(view.balance_cents)}
        option={own}
        onClick={onOwn}
      />
      <PayCard label={buyLabel(friend.name)} option={buy} onClick={onBuy} />
      <Button variant="ghost" size="sm" className="self-start" onClick={onBack}>
        Voltar
      </Button>
    </div>
  )
}

export default PresentePagamentoStep
