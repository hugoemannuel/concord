import { useState } from 'react'
import Button from '../../../shared/ui/Button'
import Input from '../../../shared/ui/Input'
import type { CreditsView } from '../api/creditos'
import { parseAmount } from '../lib/creditos'
import { balanceText, transferAmountError, transferMin, type PickedFriend } from '../lib/transferir'
import AmigoPicker from './AmigoPicker'

interface Props {
  view: CreditsView
  friend: PickedFriend | null
  amountCents: number
  message: string
  error: string | null
  onPick(friend: PickedFriend | null): void
  onReview(cents: number, message: string): void
}

/** Valor já digitado volta como "10,00" (sem o "R$"). */
const asText = (cents: number): string =>
  cents > 0 ? (cents / 100).toFixed(2).replace('.', ',') : ''

/** Amigo, valor (de R$ 1 até o saldo) e mensagem; Enter continua (é um formulário). */
function TransferirForm({
  view,
  friend,
  amountCents,
  message,
  error,
  onPick,
  onReview
}: Props): React.JSX.Element {
  const [amount, setAmount] = useState(asText(amountCents))
  const [text, setText] = useState(message)
  const cents = parseAmount(amount)
  const invalid = transferAmountError(cents, transferMin(view), view.balance_cents)

  const submit = (e: React.FormEvent): void => {
    e.preventDefault()
    if (cents && !invalid) onReview(cents, text)
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <AmigoPicker selected={friend} onPick={onPick} />
      <div className="flex flex-col gap-1.5">
        <Input
          label="Quanto você quer enviar?"
          inputMode="decimal"
          placeholder="R$ 10,00"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          error={amount.trim() ? invalid : null}
        />
        <p className="text-ds-xs text-muted">{balanceText(view.balance_cents)}</p>
      </div>
      <Input
        label="Mensagem (opcional)"
        maxLength={80}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <Button type="submit" size="lg" className="w-full" disabled={!friend || Boolean(invalid)}>
        Continuar
      </Button>
      {error && (
        <p role="alert" className="text-center text-ds-sm text-danger">
          {error}
        </p>
      )}
    </form>
  )
}

export default TransferirForm
