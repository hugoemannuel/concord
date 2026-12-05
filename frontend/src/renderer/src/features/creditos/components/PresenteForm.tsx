import { useState } from 'react'
import Button from '../../../shared/ui/Button'
import Input from '../../../shared/ui/Input'
import type { CreditsView } from '../api/creditos'
import { parseAmount } from '../lib/creditos'
import { giftAmountError, MESSAGE_MAX, transferMin, type PickedFriend } from '../lib/transferir'
import AmigoPicker from './AmigoPicker'

interface Props {
  view: CreditsView
  friend: PickedFriend | null
  amountCents: number
  message: string
  error: string | null
  onPick(friend: PickedFriend | null): void
  onChoose(cents: number, message: string): void
}

/** Valor já digitado volta como "10,00" (sem o "R$"). */
const asText = (cents: number): string =>
  cents > 0 ? (cents / 100).toFixed(2).replace('.', ',') : ''

/**
 * Amigo, valor (de R$ 1 para cima: o teto depende de como paga, no passo
 * seguinte) e mensagem; Enter continua (é um formulário).
 */
function PresenteForm({
  view,
  friend,
  amountCents,
  message,
  error,
  onPick,
  onChoose
}: Props): React.JSX.Element {
  const [amount, setAmount] = useState(asText(amountCents))
  const [text, setText] = useState(message)
  const cents = parseAmount(amount)
  const invalid = giftAmountError(cents, transferMin(view))

  const submit = (e: React.FormEvent): void => {
    e.preventDefault()
    if (cents && !invalid) onChoose(cents, text)
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <AmigoPicker selected={friend} onPick={onPick} />
      <Input
        label="Quanto você quer enviar?"
        inputMode="decimal"
        placeholder="R$ 10,00"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        error={amount.trim() ? invalid : null}
      />
      <Input
        label="Mensagem (opcional)"
        maxLength={MESSAGE_MAX}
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

export default PresenteForm
