import { useState } from 'react'
import Button from '../../../shared/ui/Button'
import Input from '../../../shared/ui/Input'
import type { CreditsView } from '../api/creditos'
import { parseAmount } from '../lib/creditos'
import { giftAmountError, MESSAGE_MAX, type PickedFriend } from '../lib/presente'
import { pontosEPreco } from '../lib/pontos'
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

/** Pontos já digitados voltam como "10". */
const asText = (cents: number): string => (cents > 0 ? String(cents / 100) : '')

/**
 * Amigo, pontos (inteiros, nos limites da compra; embaixo, quanto custa) e
 * mensagem; Enter continua (é um formulário).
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
  const invalid = giftAmountError(cents, view)

  const submit = (e: React.FormEvent): void => {
    e.preventDefault()
    if (cents && !invalid) onChoose(cents, text)
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <AmigoPicker selected={friend} onPick={onPick} />
      <div className="flex flex-col gap-1">
        <Input
          label="Quantos pontos você quer dar?"
          inputMode="numeric"
          placeholder="10"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          error={amount.trim() ? invalid : null}
        />
        {cents !== null && !invalid && (
          <p className="text-ds-sm tabular-nums text-muted">{pontosEPreco(cents)}</p>
        )}
      </div>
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
