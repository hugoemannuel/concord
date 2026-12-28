import { useState } from 'react'
import { Text, View } from 'react-native'
import { Button } from '../../../shared/ui/Button'
import { Input } from '../../../shared/ui/Input'
import type { CreditsView, PayMethod } from '../api/creditos'
import { amountError, blockedMessage, formatBRL, parseAmount } from '../lib/creditos'
import { formatPontos, pontosEPreco } from '../lib/pontos'
import { OptionCard } from './OptionCard'
import { passo, StepError } from './passos'

interface Props {
  view: CreditsView
  method: PayMethod
  busy: boolean
  error: string | null
  onSubmit: (cents: number) => void
}

const INTRO = 'Escolha quantos pontos quer comprar.'
const CARD_INTRO = `${INTRO} Você paga com cartão numa página segura do Stripe.`

/** Pacotes prontos (os pontos e o preço), "Outro" (pontos inteiros) e o resumo do escolhido. */
export function RecargaValorStep({ view, method, busy, error, onSubmit }: Props) {
  const [picked, setPicked] = useState<number | 'other'>(view.presets[0] ?? 'other')
  const [other, setOther] = useState('')
  const cents = picked === 'other' ? parseAmount(other) : picked
  const invalid = amountError(cents, view.min_cents, view.max_cents)
  const blocked = view.can_top_up ? '' : blockedMessage(view.blocked)
  const submit = (): void => {
    if (cents && !invalid && !blocked) onSubmit(cents)
  }
  return (
    <View style={passo.step}>
      <Text style={passo.text}>{method === 'card' ? CARD_INTRO : INTRO}</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel="Valor" style={passo.row}>
        {view.presets.map((v) => (
          <OptionCard key={v} wide={false} label={formatPontos(v)} hints={[formatBRL(v)]} selected={picked === v} onPress={() => setPicked(v)} />
        ))}
        <OptionCard wide={false} label="Outro" selected={picked === 'other'} onPress={() => setPicked('other')} />
      </View>
      {picked === 'other' ? (
        <Input label="Pontos" keyboardType="number-pad" autoFocus placeholder="30" value={other} onChangeText={setOther} onSubmitEditing={submit} error={other.trim() ? invalid : null} />
      ) : null}
      {cents !== null && !invalid ? <Text style={passo.strong}>{pontosEPreco(cents)}</Text> : null}
      <Button title="Continuar para o pagamento" loading={busy} disabled={Boolean(blocked) || Boolean(invalid)} onPress={submit} />
      {blocked ? <Text style={passo.muted}>{blocked}</Text> : null}
      <StepError text={error} />
    </View>
  )
}
