import { useState } from 'react'
import { Text, View } from 'react-native'
import { Button } from '../../../shared/ui/Button'
import { Input } from '../../../shared/ui/Input'
import type { CreditsView } from '../api/creditos'
import { parseAmount } from '../lib/creditos'
import { pontosEPreco } from '../lib/pontos'
import { giftAmountError, MESSAGE_MAX } from '../lib/presente'
import { usePresenteStore } from '../store/presenteStore'
import { AmigoPicker } from './AmigoPicker'
import { passo, StepError } from './passos'

/** Pontos já digitados voltam como "10". */
const asText = (cents: number): string => (cents > 0 ? String(cents / 100) : '')

/** Amigo, pontos (inteiros, nos limites da compra; embaixo, quanto custa) e mensagem. */
export function PresenteForm({ view }: { view: CreditsView }) {
  const { friend, amountCents, message, error, pickFriend, choose } = usePresenteStore()
  const [amount, setAmount] = useState(asText(amountCents))
  const [text, setText] = useState(message)
  const cents = parseAmount(amount)
  const invalid = giftAmountError(cents, view)
  const submit = (): void => {
    if (cents && !invalid) choose(cents, text)
  }
  return (
    <View style={passo.step}>
      <AmigoPicker selected={friend} onPick={pickFriend} />
      <Input label="Quantos pontos você quer dar?" keyboardType="number-pad" placeholder="10" value={amount} onChangeText={setAmount} error={amount.trim() ? invalid : null} />
      {cents !== null && !invalid ? <Text style={passo.muted}>{pontosEPreco(cents)}</Text> : null}
      <Input label="Mensagem (opcional)" maxLength={MESSAGE_MAX} value={text} onChangeText={setText} />
      <Button title="Continuar" disabled={!friend || Boolean(invalid)} onPress={submit} />
      <StepError text={error} />
    </View>
  )
}
